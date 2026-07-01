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
  
  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // Load audio metadata on mount or devotionalId change
  useEffect(() => {
    // Reset state
    setIsPlaying(false);
    setCurrentSectionIndex(0);
    setCurrentTime(0);
    setSections([]);
    setHasAudio(false);
    setIsLoading(true);

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    fetchAudioMetadata();

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [devotionalId]);

  const fetchAudioMetadata = async () => {
    try {
      const res = await fetch(`/api/audio/${devotionalId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.sections && data.sections.length > 0) {
          setSections(data.sections);
          setVoiceName(data.voiceName || 'Unknown');
          setHasAudio(true);
          
          // Setup audio element
          const firstSection = data.sections[0];
          const audio = new Audio(firstSection.audioUrl);
          audio.playbackRate = playbackRate;
          audioRef.current = audio;
        }
      }
    } catch (err) {
      console.error('Failed to load audio metadata:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Synchronize playback speed
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Main tick loop for progress monitoring
  const startTick = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const tick = () => {
      if (audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
        
        // Setup end handler or auto-advance
        if (audioRef.current.ended) {
          handleSectionEnded();
          return;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleSectionEnded = () => {
    if (currentSectionIndex < sections.length - 1) {
      // Auto-advance to next section
      const nextIndex = currentSectionIndex + 1;
      loadAndPlaySection(nextIndex);
    } else {
      // Devotional audio finished completely
      setIsPlaying(false);
      setCurrentTime(0);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
    }
  };

  const loadAndPlaySection = (index: number) => {
    if (index < 0 || index >= sections.length) return;

    if (audioRef.current) {
      audioRef.current.pause();
    }

    const nextSection = sections[index];
    const audio = new Audio(nextSection.audioUrl);
    audio.playbackRate = playbackRate;
    audioRef.current = audio;
    
    setCurrentSectionIndex(index);
    setCurrentTime(0);
    
    if (isPlaying) {
      audio.play().then(() => {
        startTick();
      }).catch(() => {
        setIsPlaying(false);
      });
    }
  };

  // ---------------------------------------------------------------------------
  // Public Playback controls
  // ---------------------------------------------------------------------------

  const play = () => {
    if (!hasAudio || !audioRef.current) return;
    
    audioRef.current.play().then(() => {
      setIsPlaying(true);
      startTick();
    }).catch((err) => {
      console.error('Playback failed:', err);
    });
  };

  const pause = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }
  };

  const seek = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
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
    } else if (audioRef.current) {
      // Replay current section if first
      seek(0);
    }
  };

  const skipForward = () => {
    if (audioRef.current) {
      const newTime = Math.min(audioRef.current.currentTime + 15, audioRef.current.duration || 0);
      seek(newTime);
    }
  };

  const skipBackward = () => {
    if (audioRef.current) {
      const newTime = Math.max(audioRef.current.currentTime - 15, 0);
      seek(newTime);
    }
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
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}
