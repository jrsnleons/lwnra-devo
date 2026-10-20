"use client";

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

export interface WordTimestamp {
  word: string;
  startTime: number;
  endTime: number;
}

export interface SentenceTimestamp {
  text: string;
  startTime: number;
  endTime: number;
  words?: WordTimestamp[];
}

export interface AudioSectionData {
  section: string;
  sectionIndex: number;
  audioUrl: string;
  duration: number;
  sentences: SentenceTimestamp[];
}

// How the currently-spoken word is emphasised.
//   off        — no per-word emphasis
//   color      — brighten the word only (no background)
//   background — gold highlight pill only (no color shift)
//   both       — brighten + pill (the default, current look)
export type WordHighlightStyle = 'off' | 'color' | 'background' | 'both';

// Read-along layout.
//   scroller  — one sentence at a time, auto-centred (default)
//   paragraph — active section as one flowing formatted block (mobile only)
export type ViewMode = 'scroller' | 'paragraph';

export interface AudioSettings {
  autoScroll: boolean;
  lineHighlight: boolean;
  wordHighlight: WordHighlightStyle;
  viewMode: ViewMode;
}

const DEFAULT_SETTINGS: AudioSettings = {
  autoScroll: true,
  lineHighlight: true,
  wordHighlight: 'both',
  viewMode: 'scroller',
};

const SETTINGS_STORAGE_KEY = 'lwnra_audio_settings';
const SPEED_STORAGE_KEY = 'lwnra_audio_speed';

export const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const MIN_SPEED = SPEED_OPTIONS[0];
const MAX_SPEED = SPEED_OPTIONS[SPEED_OPTIONS.length - 1];

/** Set the rate and keep the voice's pitch (some browsers reset it on src change). */
function applyRate(audio: HTMLAudioElement, rate: number) {
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
  audio.preservesPitch = true;
}

interface AudioPlayerContextType {
  isPlaying: boolean;
  currentSectionIndex: number; // 0-5
  currentSentenceIndex: number;
  sections: AudioSectionData[];
  totalDuration: number;
  currentTime: number;
  playbackRate: number;
  isFullPlayerOpen: boolean;
  voiceName: string;
  hasAudio: boolean;
  isLoading: boolean;
  hasInteracted: boolean;
  volume: number;
  errorMessage: string | null;
  clearError: () => void;
  settings: AudioSettings;
  updateSettings: (patch: Partial<AudioSettings>) => void;

  play: () => void;
  pause: () => void;
  seek: (time: number) => void;
  setSection: (index: number) => void;
  setSpeed: (rate: number) => void;
  toggleFullPlayer: () => void;
  nextSection: () => void;
  prevSection: () => void;
  skipForward: () => void;
  skipBackward: () => void;
  setVolume: (volume: number) => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextType | null>(null);

export function useAudioPlayer() {
  const context = useContext(AudioPlayerContext);
  if (!context) {
    throw new Error('useAudioPlayer must be used within an AudioPlayerProvider');
  }
  return context;
}

interface AudioPlayerProviderProps {
  devotionalId: string;
  children: React.ReactNode;
}

export function AudioPlayerProvider({ devotionalId, children }: AudioPlayerProviderProps) {
  const [sections, setSections] = useState<AudioSectionData[]>([]);
  const [voiceName, setVoiceName] = useState('Unknown');
  const [hasAudio, setHasAudio] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const clearError = () => setErrorMessage(null);

  // Read-along customization, persisted to localStorage. Merge over defaults so
  // adding a new setting later doesn't break saved payloads from older builds.
  const [settings, setSettings] = useState<AudioSettings>(() => {
    if (typeof window === 'undefined') return DEFAULT_SETTINGS;
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const updateSettings = (patch: Partial<AudioSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (typeof window !== 'undefined') {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      }
      return next;
    });
  };

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Restore the saved speed after mount (reading it during the first render
  // would mismatch the server-rendered markup).
  useEffect(() => {
    try {
      const saved = parseFloat(localStorage.getItem(SPEED_STORAGE_KEY) ?? '');
      if (saved >= MIN_SPEED && saved <= MAX_SPEED) setPlaybackRate(saved);
    } catch {
      /* storage blocked: stay at 1x */
    }
  }, []);
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);
  
  // Volume state (default 100%)
  const [volume, setVolumeState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('lwnra_audio_volume');
      return saved !== null ? parseFloat(saved) : 1.0;
    }
    return 1.0;
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // Lazy-init the single persistent HTMLAudioElement
  function getAudioElement(): HTMLAudioElement {
    if (!audioRef.current) {
      const audio = new Audio();
      applyRate(audio, playbackRate);
      audio.volume = volume;
      
      // iOS often refuses playback via a MediaError on the element rather than
      // a play() rejection (decode / network / CORS / unsupported source). Surface
      // the real code+message so we can diagnose from the device.
      audio.onerror = () => {
        const err = audio.error;
        const codeName =
          err?.code === 1 ? 'ABORTED'
          : err?.code === 2 ? 'NETWORK'
          : err?.code === 3 ? 'DECODE'
          : err?.code === 4 ? 'SRC_NOT_SUPPORTED'
          : 'UNKNOWN';
        const src = audio.currentSrc || audio.src || '(no src)';
        setErrorMessage(
          `Media ${codeName} (code ${err?.code ?? '?'})` +
          (err?.message ? `: ${err.message}` : '') +
          ` — src: ${src}`
        );
        setIsPlaying(false);
      };

      // Mirror native audio events into React states
      audio.onplay = () => {
        setIsPlaying(true);
        setErrorMessage(null);
        startTick();
      };
      audio.onpause = () => {
        setIsPlaying(false);
        stopTick();
      };

      audioRef.current = audio;
    }
    return audioRef.current;
  }

  const setVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (typeof window !== 'undefined') {
      localStorage.setItem('lwnra_audio_volume', clamped.toString());
    }
    
    const audio = getAudioElement();
    audio.volume = clamped;
  };

  // Synchronize playback speed
  useEffect(() => {
    if (audioRef.current) applyRate(audioRef.current, playbackRate);
  }, [playbackRate]);

  // Load audio metadata on mount or devotionalId change
  useEffect(() => {
    // Reset state
    setIsPlaying(false);
    setHasInteracted(false);
    setCurrentSectionIndex(0);
    setCurrentTime(0);
    setSections([]);
    setHasAudio(false);
    setIsLoading(true);
    stopTick();

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }

    fetchAudioMetadata();

    return () => {
      stopTick();
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [devotionalId]);

  async function fetchAudioMetadata() {
    try {
      const res = await fetch(`/api/audio/${devotionalId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.sections && data.sections.length > 0) {
          setSections(data.sections);
          setVoiceName(data.voiceName || 'Unknown');
          setHasAudio(true);
          
          // Prime the single persistent audio element with the first section URL
          const audio = getAudioElement();
          audio.src = data.sections[0].audioUrl;
          audio.load();
        }
      }
    } catch (err) {
      console.error('Failed to load audio metadata:', err);
    } finally {
      setIsLoading(false);
    }
  }

  // High-resolution progress tick loop (requestAnimationFrame at 60fps)
  function startTick() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const tick = () => {
      if (audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }

  // Stop high-resolution progress tick
  function stopTick() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }

  // Re-bind the ended callback to avoid stale closure state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    let timer: NodeJS.Timeout;

    audio.onended = () => {
      if (currentSectionIndex < sections.length - 1) {
        // Auto-advance to next section after a brief 1.5s pause
        const nextIndex = currentSectionIndex + 1;
        timer = setTimeout(() => {
          loadAndPlaySection(nextIndex, true);
        }, 1500);
      } else {
        // Devotional audio finished completely
        setIsPlaying(false);
        setCurrentTime(0);
        audio.currentTime = 0;
      }
    };

    return () => {
      audio.onended = null;
      if (timer) clearTimeout(timer);
    };
  }, [currentSectionIndex, sections]);

  function loadAndPlaySection(index: number, shouldPlay = isPlaying) {
    if (index < 0 || index >= sections.length) return;

    const audio = getAudioElement();
    const nextSection = sections[index];
    
    // Change src on the SAME audio element to bypass mobile/Safari autoplay restrictions
    audio.src = nextSection.audioUrl;
    audio.load();
    applyRate(audio, playbackRate);
    
    setCurrentSectionIndex(index);
    setCurrentTime(0);
    
    if (shouldPlay) {
      setHasInteracted(true);
      audio.volume = volume;
      audio.play().catch((err: unknown) => {
        const e = err as Error;
        console.error('Autoplay blocked or playback failed:', err);
        setErrorMessage(`play() rejected [${e?.name || 'Error'}]: ${e?.message || String(err)}`);
        setIsPlaying(false);
      });
    } else {
      setIsPlaying(false);
      audio.pause();
    }
  }

  // ---------------------------------------------------------------------------
  // Public Playback controls
  // ---------------------------------------------------------------------------

  const play = () => {
    if (!hasAudio) return;
    const audio = getAudioElement();
    setHasInteracted(true);

    // Safety net: if no src ever got primed, playback silently no-ops on iOS.
    if (!audio.src && sections[currentSectionIndex]) {
      audio.src = sections[currentSectionIndex].audioUrl;
      audio.load();
    }

    audio.volume = volume;
    audio.play().catch((err: unknown) => {
      const e = err as Error;
      console.error('Playback failed:', err);
      setErrorMessage(`play() rejected [${e?.name || 'Error'}]: ${e?.message || String(err)}`);
    });
  };

  const pause = () => {
    const audio = getAudioElement();
    audio.pause();
  };

  const seek = (time: number) => {
    const audio = getAudioElement();
    audio.currentTime = time;
    setCurrentTime(time);
  };

  const setSection = (index: number) => {
    loadAndPlaySection(index);
  };

  const setSpeed = (rate: number) => {
    const clamped = Math.min(MAX_SPEED, Math.max(MIN_SPEED, rate));
    setPlaybackRate(clamped);
    try {
      localStorage.setItem(SPEED_STORAGE_KEY, String(clamped));
    } catch {
      /* storage blocked: the choice just won't persist */
    }
  };

  const toggleFullPlayer = () => {
    setIsFullPlayerOpen(!isFullPlayerOpen);
  };

  const nextSection = () => {
    if (currentSectionIndex < sections.length - 1) {
      loadAndPlaySection(currentSectionIndex + 1);
    }
  };

  const prevSection = () => {
    if (currentSectionIndex > 0) {
      loadAndPlaySection(currentSectionIndex - 1);
    } else {
      seek(0);
    }
  };

  const skipForward = () => {
    const audio = getAudioElement();
    const newTime = Math.min(audio.currentTime + 15, audio.duration || 0);
    seek(newTime);
  };

  const skipBackward = () => {
    const audio = getAudioElement();
    const newTime = Math.max(audio.currentTime - 15, 0);
    seek(newTime);
  };

  // Find currently active sentence in active section
  const currentSection = sections[currentSectionIndex];
  let currentSentenceIndex = -1;
  
  if (currentSection && currentSection.sentences) {
    const sents = currentSection.sentences;
    for (let i = 0; i < sents.length; i++) {
      if (currentTime >= sents[i].startTime && currentTime <= sents[i].endTime) {
        currentSentenceIndex = i;
        break;
      }
    }
    
    // Fallback: if time is before first sentence, highlight first sentence.
    // If it is after last sentence, highlight last sentence.
    if (currentSentenceIndex === -1 && sents.length > 0) {
      if (currentTime < sents[0].startTime) {
        currentSentenceIndex = 0;
      } else if (currentTime > sents[sents.length - 1].endTime) {
        currentSentenceIndex = sents.length - 1;
      }
    }
  }

  const totalDuration = sections.reduce((sum, s) => sum + s.duration, 0);

  return (
    <AudioPlayerContext.Provider
      value={{
        isPlaying,
        currentSectionIndex,
        currentSentenceIndex,
        sections,
        totalDuration,
        currentTime,
        playbackRate,
        isFullPlayerOpen,
        voiceName,
        hasAudio,
        isLoading,
        hasInteracted,
        volume,
        errorMessage,
        clearError,
        settings,
        updateSettings,
        play,
        pause,
        seek,
        setSection,
        setSpeed,
        toggleFullPlayer,
        nextSection,
        prevSection,
        skipForward,
        skipBackward,
        setVolume,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}
