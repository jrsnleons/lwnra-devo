"use client";

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { track } from '@/lib/analytics/client';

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
const resumeKey = (devotionalId: string) => `lwnra_audio_resume_${devotionalId}`;
/** Positions this close to the start or end of a part aren't worth resuming. */
const RESUME_EDGE_SECONDS = 3;
const RESUME_SAVE_MS = 2000;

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
  /** Seconds into the whole devotional where the last visit stopped, until playback starts again. */
  resumeAt: number | null;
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
  /** Shown on the lock screen and in Control Center while it plays. */
  title?: string;
  /** Second line on the lock screen, e.g. the scripture reference. */
  subtitle?: string;
  children: React.ReactNode;
}

const LOCK_SCREEN_ARTWORK = [
  { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
  { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
];

export function AudioPlayerProvider({ devotionalId, title, subtitle, children }: AudioPlayerProviderProps) {
  const [sections, setSections] = useState<AudioSectionData[]>([]);
  const [voiceName, setVoiceName] = useState('Unknown');
  const [hasAudio, setHasAudio] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [resumeAt, setResumeAt] = useState<number | null>(null);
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
  // Mirrors of state the audio element's callbacks need (they outlive renders).
  const devotionalIdRef = useRef(devotionalId);
  const sectionIndexRef = useRef(0);
  const lastSavedRef = useRef(0);
  devotionalIdRef.current = devotionalId;

  /**
   * Remember where this device stopped, so the devotional can pick up from
   * there. The element carries the id it was primed for: its late pause event
   * after a day change must not file the old position under the new day.
   */
  function saveResume() {
    const audio = audioRef.current;
    const id = audio?.dataset.devotionalId;
    if (!audio || !id) return;
    try {
      localStorage.setItem(
        resumeKey(id),
        JSON.stringify({ s: sectionIndexRef.current, t: Math.round(audio.currentTime * 10) / 10 })
      );
    } catch {
      /* storage blocked: nothing to resume from */
    }
  }

  function clearResume() {
    try {
      localStorage.removeItem(resumeKey(devotionalIdRef.current));
    } catch {
      /* storage blocked */
    }
  }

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
        if (!audio.ended) saveResume();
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

  // Phones often kill a backgrounded tab without a pause event.
  useEffect(() => {
    const onHide = () => {
      if (audioRef.current && !audioRef.current.paused) saveResume();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
    // saveResume reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize playback speed
  useEffect(() => {
    if (audioRef.current) applyRate(audioRef.current, playbackRate);
  }, [playbackRate]);

  // Load audio metadata on mount or devotionalId change
  useEffect(() => {
    // Reset state
    setIsPlaying(false);
    setHasInteracted(false);
    setResumeAt(null);
    sectionIndexRef.current = 0;
    setCurrentSectionIndex(0);
    setCurrentTime(0);
    setSections([]);
    setHasAudio(false);
    setIsLoading(true);
    stopTick();

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      delete audioRef.current.dataset.devotionalId;
    }

    fetchAudioMetadata();

    return () => {
      stopTick();
      if (audioRef.current) {
        // Save before pausing: the day is about to change under the element.
        if (!audioRef.current.paused) saveResume();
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
          
          // Prime the single persistent audio element with the section to start
          // from: where the last visit stopped, or the first one.
          const audio = getAudioElement();
          const saved = readResume(data.sections);
          const start = saved?.s ?? 0;
          sectionIndexRef.current = start;
          setCurrentSectionIndex(start);
          audio.src = data.sections[start].audioUrl;
          audio.dataset.devotionalId = devotionalId;
          audio.load();
          if (saved && saved.t > 0) {
            // iOS ignores a currentTime set before the metadata has loaded.
            audio.addEventListener('loadedmetadata', () => { audio.currentTime = saved.t; }, { once: true });
            setCurrentTime(saved.t);
            setResumeAt(
              data.sections.slice(0, start).reduce((sum: number, sec: AudioSectionData) => sum + (sec.duration || 0), 0) + saved.t
            );
          }
        }
      }
    } catch (err) {
      console.error('Failed to load audio metadata:', err);
    } finally {
      setIsLoading(false);
    }
  }

  /** The saved position for this devotional, if it's still inside a part. */
  function readResume(list: AudioSectionData[]): { s: number; t: number } | null {
    try {
      const raw = localStorage.getItem(resumeKey(devotionalIdRef.current));
      if (!raw) return null;
      const { s, t } = JSON.parse(raw) as { s: number; t: number };
      const section = list[s];
      if (!section || typeof t !== 'number' || !(t >= 0)) return null;
      // Nothing to pick up at the very start; near the end, start the part again.
      if (t < RESUME_EDGE_SECONDS) return s > 0 ? { s, t: 0 } : null;
      if (section.duration && t > section.duration - RESUME_EDGE_SECONDS) {
        return s < list.length - 1 ? { s: s + 1, t: 0 } : null;
      }
      return { s, t };
    } catch {
      return null;
    }
  }

  // High-resolution progress tick loop (requestAnimationFrame at 60fps)
  function startTick() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const tick = () => {
      if (audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
        const now = performance.now();
        if (now - lastSavedRef.current > RESUME_SAVE_MS) {
          lastSavedRef.current = now;
          saveResume();
        }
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
        track('audio_complete', { devotionalId: devotionalIdRef.current || null });
        clearResume();
        setResumeAt(null);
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
    
    sectionIndexRef.current = index;
    setCurrentSectionIndex(index);
    setCurrentTime(0);
    setResumeAt(null);
    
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
      saveResume();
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
    setResumeAt(null);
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
    saveResume();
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

  // Like a music player: a few seconds in, "previous" restarts the part first.
  const prevSection = () => {
    if (currentSectionIndex > 0 && getAudioElement().currentTime < RESUME_EDGE_SECONDS) {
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

  // Lock screen, Control Center, headphones and car controls (Media Session API).
  // Handlers are re-registered every render so they always call the current
  // functions; that's cheap and avoids stale closures.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !hasInteracted) return;
    const ms = navigator.mediaSession;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => play()],
      ['pause', () => pause()],
      ['seekbackward', () => skipBackward()],
      ['seekforward', () => skipForward()],
      ['previoustrack', () => prevSection()],
      ['nexttrack', () => nextSection()],
      ['seekto', (d) => d.seekTime != null && seek(d.seekTime)],
    ];
    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Older browsers reject actions they don't know.
      }
    }
  });

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !hasInteracted) return;
    const ms = navigator.mediaSession;
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: title || 'Today’s devotional',
        artist: [subtitle, voiceName !== 'Unknown' ? `Read by ${voiceName}` : null].filter(Boolean).join(' · '),
        album: 'LWNRA Devotionals',
        artwork: LOCK_SCREEN_ARTWORK,
      });
    }
  }, [hasInteracted, title, subtitle, voiceName]);

  // Play state and position, so the lock screen shows the right button and progress.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !hasInteracted) return;
    const ms = navigator.mediaSession;
    ms.playbackState = isPlaying ? 'playing' : 'paused';
    const duration = sections[currentSectionIndex]?.duration ?? 0;
    if (duration > 0 && 'setPositionState' in ms) {
      try {
        ms.setPositionState({ duration, playbackRate, position: Math.min(duration, Math.max(0, audioRef.current?.currentTime ?? 0)) });
      } catch {
        // Some browsers throw while the duration is still unknown.
      }
    }
  }, [hasInteracted, isPlaying, currentSectionIndex, playbackRate, sections]);

  // Clear the lock-screen controls when leaving the devotional.
  useEffect(
    () => () => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      navigator.mediaSession.metadata = null;
      for (const action of ['play', 'pause', 'seekbackward', 'seekforward', 'previoustrack', 'nexttrack', 'seekto'] as MediaSessionAction[]) {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          /* ignore */
        }
      }
    },
    [],
  );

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
        resumeAt,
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
