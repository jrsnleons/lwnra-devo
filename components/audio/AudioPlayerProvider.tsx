"use client";

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

export interface SentenceTimestamp {
  text: string;
  startTime: number;
  endTime: number;
}

export interface AudioSectionData {
  section: string;
  sectionIndex: number;
  audioUrl: string;
  duration: number;
  sentences: SentenceTimestamp[];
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
  
  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);
  
  // Volume state (default 50%)
  const [volume, setVolumeState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('lwnra_audio_volume');
      return saved !== null ? parseFloat(saved) : 0.5;
    }
    return 0.5;
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const fadeRafRef = useRef<number | null>(null);

  // Lazy-init the single persistent HTMLAudioElement
  function getAudioElement(): HTMLAudioElement {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.playbackRate = playbackRate;
      audio.volume = volume;
      
      // Mirror native audio events into React states
      audio.onplay = () => {
        setIsPlaying(true);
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

  // Smoothly fades the volume of the audio element to the target volume
  const fadeVolume = (target: number, duration: number, onComplete?: () => void) => {
    const audio = getAudioElement();
    if (fadeRafRef.current) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
    
    const startVolume = audio.volume;
    const volumeDiff = target - startVolume;
    if (Math.abs(volumeDiff) < 0.01) {
      audio.volume = target;
      onComplete?.();
      return;
    }
    
    const startTime = performance.now();
    
    const tick = () => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // easeInOutQuad curve
      const easeProgress = progress < 0.5 
        ? 2 * progress * progress 
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;
        
      audio.volume = startVolume + (volumeDiff * easeProgress);
      
      if (progress < 1) {
        fadeRafRef.current = requestAnimationFrame(tick);
      } else {
        audio.volume = target;
        fadeRafRef.current = null;
        onComplete?.();
      }
    };
    
    fadeRafRef.current = requestAnimationFrame(tick);
  };

  const setVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (typeof window !== 'undefined') {
      localStorage.setItem('lwnra_audio_volume', clamped.toString());
    }
    
    const audio = getAudioElement();
    // Cancel active fade and set volume directly for immediate user feedback
    if (fadeRafRef.current) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
    audio.volume = clamped;
  };

  // Synchronize playback speed
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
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

    if (fadeRafRef.current) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }

    fetchAudioMetadata();

    return () => {
      stopTick();
      if (fadeRafRef.current) {
        cancelAnimationFrame(fadeRafRef.current);
      }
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
    audio.playbackRate = playbackRate;
    
    setCurrentSectionIndex(index);
    setCurrentTime(0);
    
    if (shouldPlay) {
      setHasInteracted(true);
      audio.volume = 0;
      audio.play().then(() => {
        fadeVolume(volume, 800);
      }).catch((err) => {
        console.error('Autoplay blocked or playback failed:', err);
        setIsPlaying(false);
      });
    } else {
      setIsPlaying(false);
      audio.pause();
      audio.volume = volume;
    }
  }

  // ---------------------------------------------------------------------------
  // Public Playback controls
  // ---------------------------------------------------------------------------

  const play = () => {
    if (!hasAudio) return;
    const audio = getAudioElement();
    setHasInteracted(true);
    
    if (audio.paused) {
      audio.volume = 0;
    }
    
    audio.play().then(() => {
      fadeVolume(volume, 800);
    }).catch((err) => {
      console.error('Playback failed:', err);
    });
  };

  const pause = () => {
    const audio = getAudioElement();
    fadeVolume(0, 800, () => {
      audio.pause();
      audio.volume = volume;
    });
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
    setPlaybackRate(rate);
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
