"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  BookOpen,
  BookText,
  HelpCircle,
  Sparkles,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Share2,
  Heart,
  Calendar as CalendarIcon,
  X,
  Bookmark,
  ChevronDown,
  Info,
  Search,
  ArrowUp,
  Copy,
  Image as ImageIcon,
  AlertCircle,
  Loader2,
  Headphones
} from 'lucide-react';
import { Cross, SectionLabel } from '@/app/DashboardComponents';
import ThemeToggle from '@/components/ThemeToggle';
import PushNotificationButton from '@/components/PushNotificationButton';
import { useTheme } from '@/components/ThemeProvider';
import dynamic from 'next/dynamic';
import SwipeableDrawer from './SwipeableDrawer';
import { stripVerseNumbers, tokenizeHighlights } from '@/lib/text/highlight';
import { formatLongDate, formatMonthYear } from '@/lib/format/date';
import { AudioPlayerProvider, useAudioPlayer } from './audio/AudioPlayerProvider';
import MiniPlayer from './audio/MiniPlayer';
import FullPlayer from './audio/FullPlayer';

const LookupModal = dynamic(() => import('@/components/LookupModal'), { ssr: false });
const A2HSOnboarding = dynamic(() => import('@/components/A2HSOnboarding'), { ssr: false });

const renderTextWithNotes = (text: string) => {
  if (!text) return null;
  const parts = text.split(/(\[[^\]]+\])/);
  return parts.map((part, i) => {
    if (part.startsWith('[') && part.endsWith(']')) {
      return (
        <span
          key={i}
          className="text-[10px] sm:text-[11px] font-sans italic opacity-60 bg-black/[0.04] dark:bg-white/[0.04] px-1 py-0.5 rounded-sm border border-black/[0.05] dark:border-white/[0.05] inline-block mx-0.5 cursor-help select-none"
          title="Translator's note"
        >
          {part}
        </span>
      );
    }
    return part;
  });
};

const GOLD = '#c9a96e';

// Feature flag: the "Image" share button (highlight → branded image) is built
// and working but hidden from users for now. Flip to true to re-enable —
// handleShareImage and the /api/og route are fully intact.
const ENABLE_SHARE_IMAGE = false;

const TEXT_COLORS = {
  default: {
    light: 'text-[#8a7f72]',
    dark: 'dark:text-[#a49888]'
  },
  ebony: {
    light: 'text-[#1a1612]',
    dark: 'dark:text-[#f8f5ee]'
  },
  brown: {
    light: 'text-[#614124]',
    dark: 'dark:text-[#dfc8b3]'
  },
  green: {
    light: 'text-[#224732]',
    dark: 'dark:text-[#b8c6be]'
  }
};

interface Devotional {
  id: string;
  createdTime: Date | string;
  permalinkUrl: string;
  scripture: string;
  verses: string[];
  reflectionQuestions: string[];
  content: string;
  title: string;
  prayer: string;
  fetchedAt?: Date | string;
}

interface CompactDevotional {
  id: string;
  title: string;
  createdTime: Date | string;
}

interface ScriptureTranslation {
  translation: string;
  reference: string;
  verseText: string;
}

interface DevotionalClientWrapperProps {
  initialDevotional: Devotional;
  allDevotionalsList?: CompactDevotional[];
  olderUrl: string | null;
  newerUrl: string | null;
  tokenStatus: string;
  scriptureTranslations?: ScriptureTranslation[];
  announcementActive?: boolean;
  announcementText?: string;
}

const TRANSLATION_ORDER = ['ESV', 'NIV', 'NLT'] as const;

function ReaderPlayButton() {
  const { hasAudio, isPlaying, play, pause, isFullPlayerOpen, toggleFullPlayer } = useAudioPlayer();
  
  if (!hasAudio) return null;
  
  const handleClick = () => {
    if (isPlaying) {
      pause();
    } else {
      play();
      if (!isFullPlayerOpen) {
        toggleFullPlayer();
      }
    }
  };
  
  return (
    <button
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-sans font-semibold uppercase tracking-wider bg-[#c9a96e]/10 hover:bg-[#c9a96e]/20 border border-[#c9a96e]/30 text-[#c9a96e] rounded-full transition-all cursor-pointer select-none"
    >
      <Headphones size={11} className={isPlaying ? 'animate-bounce' : ''} />
      {isPlaying ? 'Pause' : 'Listen'}
    </button>
  );
}

export default function DevotionalClientWrapper({
  initialDevotional,
  allDevotionalsList,
  olderUrl,
  newerUrl,
  tokenStatus,
  scriptureTranslations = [],
  announcementActive = false,
  announcementText = ''
}: DevotionalClientWrapperProps) {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  
  const [isAnnouncementDismissed, setIsAnnouncementDismissed] = useState(false);
  
  useEffect(() => {
    const dismissed = localStorage.getItem('announcementDismissed');
    if (dismissed === announcementText) {
      setIsAnnouncementDismissed(true);
    }
  }, [announcementText]);

  const handleDismissBanner = () => {
    setIsAnnouncementDismissed(true);
    localStorage.setItem('announcementDismissed', announcementText);
  };
  
  // Client-side state for the active devotional (allows offline/favorite swaps)
  const [currentDevotional, setCurrentDevotional] = useState<Devotional>(initialDevotional);
  const [favorites, setFavorites] = useState<Devotional[]>([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);

  useEffect(() => {
    const isStandaloneMedia = window.matchMedia('(display-mode: standalone)').matches;
    const isIOSStandalone = (window.navigator as any).standalone === true;
    setIsStandalone(isStandaloneMedia || isIOSStandalone);
  }, []);

  const triggerInstall = () => {
    window.dispatchEvent(new CustomEvent('lwnra-trigger-install'));
  };

  // Swipe animation direction: null = idle, 'left' = swiping to newer, 'right' = swiping to older
  const [swipeDir, setSwipeDir] = useState<'left' | 'right' | null>(null);
  
  // Modal states
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [isArchiveVisible, setIsArchiveVisible] = useState(false);
  const [devotionalsList, setDevotionalsList] = useState<CompactDevotional[]>(allDevotionalsList || []);
  const [isLoadingArchive, setIsLoadingArchive] = useState(false);

  useEffect(() => {
    if (isArchiveOpen && devotionalsList.length === 0) {
      setIsLoadingArchive(true);
      fetch('/api/archive')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setDevotionalsList(data);
          }
        })
        .catch(err => console.error('Failed to load archive:', err))
        .finally(() => setIsLoadingArchive(false));
    }
  }, [isArchiveOpen, devotionalsList]);
  const archiveCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [archiveTab, setArchiveTab] = useState<'list' | 'calendar' | 'favorites'>('list');
  const [archiveSearch, setArchiveSearch] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Font Size states & Streaks
  const [fontSize, setFontSize] = useState<number>(14);
  const [textColorOption, setTextColorOption] = useState<'default' | 'ebony' | 'brown' | 'green'>('default');
  const [streak, setStreak] = useState<number>(0);
  const [isFocused, setIsFocused] = useState(false);
  const [fontTheme, setFontTheme] = useState<'sans' | 'serif'>('serif');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  // Reading history — tracks which devotional IDs have been read (localStorage only)
  const [readHistory, setReadHistory] = useState<Set<string>>(new Set());

  // Verse bookmarks — user's personal saved scripture collection (localStorage only)
  const [verseBookmarks, setVerseBookmarks] = useState<Array<{reference: string; text: string; devotionalTitle: string; savedAt: string}>>([]);
  const [showBookmarkToast, setShowBookmarkToast] = useState<string | null>(null);

  // Bible Lookup & Audio Player States
  const [isLookupOpen, setIsLookupOpen] = useState(false);
  const [isAudioPlayerOpen, setIsAudioPlayerOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [activeTranslation, setActiveTranslation] = useState<string>('ESV');
  const [cachedTranslations, setCachedTranslations] = useState<ScriptureTranslation[]>(scriptureTranslations);
  const [isTranslationDropdownOpen, setIsTranslationDropdownOpen] = useState(false);

  // Highlights states & selection coordinates
  const [highlights, setHighlights] = useState<string[]>([]);
  // Which highlight's "Remove" pill is currently revealed by a tap. Hover shows
  // it on desktop; touch has no hover, so tapping a highlight toggles this.
  const [activeHighlightKey, setActiveHighlightKey] = useState<string | null>(null);
  const [selectedText, setSelectedText] = useState('');
  // Which article region the current selection sits in — drives the share-image
  // citation: 'verse' → scripture reference, 'exposition' → devotional title.
  const [selectedRegion, setSelectedRegion] = useState<'verse' | 'exposition' | null>(null);
  const [selectionCoords, setSelectionCoords] = useState<{ top: number; left: number } | null>(null);
  const [isSharingImage, setIsSharingImage] = useState(false);

  // Verse Popup Modal
  const [activeVerseModal, setActiveVerseModal] = useState<{ reference: string; text: string | null; verses?: { verse: number; text: string }[] } | null>(null);

  const [siteUrl, setSiteUrl] = useState('https://devo.livingwordnra.com');

  // Check if we have standard page navigation available
  const hasOlder = isOffline
    ? favorites.findIndex(f => f.id === currentDevotional.id) < favorites.length - 1
    : !!olderUrl;
  const hasNewer = isOffline
    ? favorites.findIndex(f => f.id === currentDevotional.id) > 0
    : !!newerUrl;

  // Swipe gesture tracking refs
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  
  // Check online status and load favorites
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setSiteUrl(window.location.origin);
    }
    setIsOffline(!navigator.onLine);
    
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    const savedFavs = localStorage.getItem('lwnra_favorites');
    if (savedFavs) {
      try {
        setFavorites(JSON.parse(savedFavs));
      } catch (e) {
        console.error("Error loading favorites", e);
      }
    }

    // Load font size preference from localStorage
    const savedFontSize = localStorage.getItem('lwnra_font_size');
    if (savedFontSize) {
      const parsed = parseInt(savedFontSize, 10);
      if (!isNaN(parsed)) setFontSize(parsed);
    }

    // Load text color preference from localStorage
    const savedTextColor = localStorage.getItem('lwnra_text_color_option');
    if (savedTextColor === 'default' || savedTextColor === 'ebony' || savedTextColor === 'brown' || savedTextColor === 'green') {
      setTextColorOption(savedTextColor as any);
    }

    // Load font theme preference from localStorage
    const savedFontTheme = localStorage.getItem('lwnra_font_theme');
    if (savedFontTheme === 'sans' || savedFontTheme === 'serif') {
      setFontTheme(savedFontTheme as any);
    }

    // Load reading history from localStorage
    const savedHistory = localStorage.getItem('lwnra_reading_history');
    if (savedHistory) {
      try {
        const arr = JSON.parse(savedHistory);
        if (Array.isArray(arr)) setReadHistory(new Set(arr));
      } catch (_) {}
    }

    // Load verse bookmarks
    const savedBookmarks = localStorage.getItem('lwnra_verse_bookmarks');
    if (savedBookmarks) {
      try {
        setVerseBookmarks(JSON.parse(savedBookmarks));
      } catch (_) {}
    }

    
    // Load preferred translation
    const savedTranslation = localStorage.getItem('lwnra_preferred_translation');
    if (savedTranslation && TRANSLATION_ORDER.includes(savedTranslation as any)) {
      setActiveTranslation(savedTranslation);
    }

    // Streak tracking
    const today = new Date().toLocaleDateString('sv');
    const lastRead = localStorage.getItem('lwnra_last_read_date');
    const savedStreak = localStorage.getItem('lwnra_streak_count');
    
    let currentStreak = savedStreak ? parseInt(savedStreak, 10) : 0;
    
    if (lastRead) {
      if (lastRead === today) {
        // Already read today, do nothing
      } else {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toLocaleDateString('sv');
        
        if (lastRead === yesterdayStr) {
          currentStreak += 1;
        } else {
          currentStreak = 1;
        }
        localStorage.setItem('lwnra_last_read_date', today);
        localStorage.setItem('lwnra_streak_count', currentStreak.toString());
      }
    } else {
      currentStreak = 1;
      localStorage.setItem('lwnra_last_read_date', today);
      localStorage.setItem('lwnra_streak_count', currentStreak.toString());
    }
    setStreak(currentStreak);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const increaseFontSize = () => {
    setFontSize(prev => {
      const next = Math.min(prev + 1, 22);
      localStorage.setItem('lwnra_font_size', next.toString());
      return next;
    });
  };

  const decreaseFontSize = () => {
    setFontSize(prev => {
      const next = Math.max(prev - 1, 12);
      localStorage.setItem('lwnra_font_size', next.toString());
      return next;
    });
  };

  const handleTextColorChange = (option: 'default' | 'ebony' | 'brown' | 'green') => {
    setTextColorOption(option);
    localStorage.setItem('lwnra_text_color_option', option);
  };

  // Lock body scroll when any modal is open
  useEffect(() => {
    if (activeVerseModal || isLookupOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [activeVerseModal, isLookupOpen]);

  // Update isFavorite status
  useEffect(() => {
    setIsFavorite(favorites.some(fav => fav.id === currentDevotional.id));
  }, [favorites, currentDevotional]);

  // Toggle favorite
  const toggleFavorite = () => {
    let updated: Devotional[];
    if (isFavorite) {
      updated = favorites.filter(fav => fav.id !== currentDevotional.id);
      setIsFavorite(false);
    } else {
      updated = [...favorites, currentDevotional];
      setIsFavorite(true);
    }
    setFavorites(updated);
    localStorage.setItem('lwnra_favorites', JSON.stringify(updated));
  };

  // Handle sharing
  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  const shareDevotional = async () => {
    setIsShareModalOpen(false);
    const shareUrl = window.location.origin + (currentDevotional.id ? `/?id=${currentDevotional.id}` : '');
    const shareText = currentDevotional.scripture
      ? `${currentDevotional.scripture} \u2014 ${currentDevotional.title}`
      : currentDevotional.title;
    await performShare(`LWNRA Devotional: ${currentDevotional.title}`, shareText, shareUrl);
  };

  const shareMainLink = async () => {
    setIsShareModalOpen(false);
    const shareUrl = window.location.origin;
    const shareText = "Daily reflection and devotionals from Living Word NRA";
    await performShare("LWNRA Devotionals", shareText, shareUrl);
  };

  const performShare = async (title: string, text: string, url: string) => {
    const shareData = {
      title,
      text,
      url,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        // User cancelled or share failed silently
        if ((err as Error)?.name !== 'AbortError') {
          console.warn('Share failed:', err);
        }
      }
    } else {
      // Fallback: copy link to clipboard with a visual feedback
      try {
        await navigator.clipboard.writeText(url);
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      } catch (err) {
        console.warn('Clipboard copy failed:', err);
      }
    }
  };

  // Bookmark a verse reference to personal collection
  const bookmarkVerse = (reference: string, text: string) => {
    setVerseBookmarks(prev => {
      const alreadyBookmarked = prev.some(b => b.reference.toLowerCase() === reference.toLowerCase());
      let updated;
      if (alreadyBookmarked) {
        updated = prev.filter(b => b.reference.toLowerCase() !== reference.toLowerCase());
        setShowBookmarkToast(`Removed "${reference}" from My Verses`);
      } else {
        updated = [...prev, {
          reference,
          text: text.slice(0, 200),
          devotionalTitle: currentDevotional.title,
          savedAt: new Date().toISOString(),
        }];
        setShowBookmarkToast(`"${reference}" saved to My Verses`);
      }
      localStorage.setItem('lwnra_verse_bookmarks', JSON.stringify(updated));
      setTimeout(() => setShowBookmarkToast(null), 2500);
      return updated;
    });
  };

  // Calendar states
  const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date());

  // Update current devotional when server prop changes + auto-scroll to top + reset animation
  useEffect(() => {
    setSwipeDir(null);
    setCurrentDevotional(initialDevotional);
    setCachedTranslations(scriptureTranslations);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Mark this devotional as read in history
    if (initialDevotional?.id) {
      setReadHistory(prev => {
        if (prev.has(initialDevotional.id)) return prev;
        const updated = new Set(prev);
        updated.add(initialDevotional.id);
        // Persist to localStorage, keep last 200 entries max
        const arr = Array.from(updated).slice(-200);
        localStorage.setItem('lwnra_reading_history', JSON.stringify(arr));
        return new Set(arr);
      });
    }
  }, [initialDevotional, scriptureTranslations]);

  const handleTranslationChange = (translation: string) => {
    setActiveTranslation(translation);
    localStorage.setItem('lwnra_preferred_translation', translation);
  };


  // Load site URL client-side to avoid hydration warnings
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setSiteUrl(window.location.origin);
    }
  }, []);

  // Load highlights for the active devotional
  useEffect(() => {
    if (currentDevotional?.id) {
      const saved = localStorage.getItem(`lwnra_highlights_${currentDevotional.id}`);
      if (saved) {
        try {
          setHighlights(JSON.parse(saved));
        } catch (e) {
          console.error("Error loading highlights", e);
          setHighlights([]);
        }
      } else {
        setHighlights([]);
      }
    }
  }, [currentDevotional?.id]);

  // Hide highlighter tooltip on scroll and update scroll progress to keep UI clean
  useEffect(() => {
    const handleScroll = () => {
      setSelectedText('');

      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        const progress = (window.scrollY / totalHeight) * 100;
        setScrollProgress(progress);
      } else {
        setScrollProgress(0);
      }

      if (window.scrollY > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Walk up from the selection anchor; return the highlightable region it sits
  // in ('verse' | 'exposition'), or null if the selection isn't highlightable.
  const getSelectionRegion = (selection: Selection): 'verse' | 'exposition' | null => {
    let node: Node | null = selection.anchorNode;
    while (node) {
      if (node instanceof HTMLElement && node.classList.contains('highlightable-content')) {
        const region = node.dataset.region;
        return region === 'verse' || region === 'exposition' ? region : 'exposition';
      }
      node = node.parentNode;
    }
    return null;
  };

  const captureSelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) {
      setSelectedText('');
      setSelectedRegion(null);
      return;
    }

    const text = selection.toString().trim();
    if (text.length < 3) {
      setSelectedText('');
      setSelectedRegion(null);
      return;
    }

    const region = getSelectionRegion(selection);
    if (!region) {
      setSelectedText('');
      setSelectedRegion(null);
      return;
    }

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    // On some mobile browsers the rect can be empty mid-gesture; skip until valid.
    if (rect.width === 0 && rect.height === 0) return;

    // Clamp horizontally so the toolbar never overflows the viewport edge.
    const clampedLeft = Math.min(Math.max(rect.left + rect.width / 2, 80), window.innerWidth - 80);
    // Position above the selection, or below it if there isn't room at the top.
    const top = rect.top - 45 < 8 ? rect.bottom + 12 : rect.top - 45;

    setSelectionCoords({ top, left: clampedLeft });
    setSelectedText(text);
    setSelectedRegion(region);
  };

  // Monitor text selections. Driven by `selectionchange` so it works on touch
  // devices too (mobile fires neither mouseup nor keyup for text selection).
  // Debounced so the toolbar appears once the selection settles rather than
  // flickering during an active drag.
  useEffect(() => {
    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    const handleSelectionChange = () => {
      const selection = window.getSelection();
      // Collapsed/empty selection: hide the toolbar immediately.
      if (!selection || selection.isCollapsed || selection.toString().trim().length < 3) {
        if (settleTimer) clearTimeout(settleTimer);
        setSelectedText('');
        return;
      }
      // Wait for the selection to stop changing before capturing it.
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        captureSelection();
      }, 350);
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      if (settleTimer) clearTimeout(settleTimer);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't fire when typing in an input, textarea, or contenteditable
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) return;

      switch (e.key) {
        case 'ArrowLeft':
          if (hasOlder && !isOffline && olderUrl) { e.preventDefault(); router.push(olderUrl); }
          break;
        case 'ArrowRight':
          if (hasNewer && !isOffline && newerUrl) { e.preventDefault(); router.push(newerUrl); }
          break;
        case 'Escape':
          if (isArchiveOpen) setIsArchiveOpen(false);
          if (isLookupOpen) setIsLookupOpen(false);
          if (activeVerseModal) setActiveVerseModal(null);
          break;
        case 'f':
        case 'F':
          if (!isArchiveOpen && !isLookupOpen && !activeVerseModal) {
            setIsFocused(prev => !prev);
          }
          break;
        case 'b':
        case 'B':
          if (!isArchiveOpen && !isLookupOpen && !activeVerseModal) {
            toggleFavorite();
          }
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasOlder, hasNewer, olderUrl, newerUrl, isOffline, isArchiveOpen, isLookupOpen, activeVerseModal]);

  // Archive open/close with animation
  const openArchive = () => {
    if (archiveCloseTimer.current) clearTimeout(archiveCloseTimer.current);
    setIsArchiveOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setIsArchiveVisible(true)));
  };
  const closeArchive = () => {
    setIsArchiveVisible(false);
    archiveCloseTimer.current = setTimeout(() => setIsArchiveOpen(false), 340);
  };

  // Alias retained for the desktop mouseup/keyup handlers.
  const handleTextSelection = captureSelection;

  const addHighlight = () => {
    if (!selectedText || !currentDevotional?.id) return;

    if (highlights.some(h => h.toLowerCase() === selectedText.toLowerCase())) {
      setSelectedText('');
      window.getSelection()?.removeAllRanges();
      return;
    }

    const updated = [...highlights, selectedText];
    setHighlights(updated);
    localStorage.setItem(`lwnra_highlights_${currentDevotional.id}`, JSON.stringify(updated));

    setSelectedText('');
    window.getSelection()?.removeAllRanges();
  };

  const removeHighlight = (text: string) => {
    if (!currentDevotional?.id) return;
    const updated = highlights.filter(h => h.toLowerCase() !== text.toLowerCase());
    setHighlights(updated);
    localStorage.setItem(`lwnra_highlights_${currentDevotional.id}`, JSON.stringify(updated));
  };

  const handleQuickShare = async () => {
    if (!selectedText || !currentDevotional) return;

    const formattedQuote = `"${selectedText}"\n— ${currentDevotional.title} | LWNRA Devotionals`;

    try {
      await navigator.clipboard.writeText(formattedQuote);
      setCopySuccess(true);
      setTimeout(() => {
        setCopySuccess(false);
        setSelectedText('');
        window.getSelection()?.removeAllRanges();
      }, 1200);
    } catch (err) {
      console.error("Failed to copy text: ", err);
    }
  };

  // Render the selected text as a branded square image (via /api/og verse mode)
  // and offer it through the native share sheet, falling back to a download.
  const handleShareImage = async () => {
    if (!selectedText || !currentDevotional || isSharingImage) return;
    setIsSharingImage(true);
    try {
      const isExposition = selectedRegion === 'exposition';
      const quoteText = isExposition ? selectedText : stripVerseNumbers(selectedText);

      const params = new URLSearchParams();
      params.set('mode', 'verse');
      params.set('text', quoteText);
      if (isExposition) {
        // Exposition highlight → cite the devotional title in italic serif.
        params.set('reference', currentDevotional.title);
        params.set('citationStyle', 'title');
      } else if (currentDevotional.scripture && currentDevotional.scripture !== 'Scripture Reading') {
        // Verse highlight → cite the scripture reference in gold caps.
        params.set('reference', currentDevotional.scripture);
      }
      params.set('attribution', `${currentDevotional.title} · LWNRA Devotionals`);

      // Abort the image request if it stalls, so the button never gets stuck
      // in a permanent loading state (the spinner is driven by isSharingImage).
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      let res: Response;
      try {
        res = await fetch(`/api/og?${params.toString()}`, { signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }
      if (!res.ok) throw new Error('Image generation failed');
      const blob = await res.blob();
      const file = new File([blob], 'lwnra-verse.png', { type: 'image/png' });

      // Prefer the native share sheet with the image file attached.
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'LWNRA Devotional',
          text: `"${selectedText}"`,
        });
      } else {
        // Fallback: download the image so the user can share it manually.
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = 'lwnra-verse.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(objectUrl);
      }

      setSelectedText('');
      window.getSelection()?.removeAllRanges();
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        console.error('Failed to share image:', err);
      }
    } finally {
      setIsSharingImage(false);
    }
  };

  // Swipe gesture handlers — triggers animation then navigates.
  // The swipe must START within EDGE_ZONE px of the left/right screen edge, so
  // dragging to highlight text anywhere in the middle never changes devotionals.
  const EDGE_ZONE = 40;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const startX = touchStartX.current;
    const startY = touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    // Never navigate while the user is selecting or has selected text.
    if (selectedText || (window.getSelection()?.toString().trim().length ?? 0) > 0) return;

    // Only edge-initiated swipes count — the middle is a safe zone for selection.
    const startedAtEdge = startX <= EDGE_ZONE || startX >= window.innerWidth - EDGE_ZONE;
    if (!startedAtEdge) return;

    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    // Only register horizontal swipes (must be more horizontal than vertical)
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0 && hasNewer && newerUrl && !isOffline) {
        // Swipe left → go to newer (card exits left)
        setSwipeDir('left');
        setTimeout(() => { router.push(newerUrl); }, 280);
      }
      if (dx > 0 && hasOlder && olderUrl && !isOffline) {
        // Swipe right → go to older (card exits right)
        setSwipeDir('right');
        setTimeout(() => { router.push(olderUrl); }, 280);
      }
    }
  };

  // Fetch Verse on Click
  const handleVerseClick = async (reference: string) => {
    setActiveVerseModal({ reference, text: null });
    try {
      const res = await fetch(`/api/bible?reference=${encodeURIComponent(reference)}&translation=${activeTranslation}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setActiveVerseModal({ reference, text: data.text, verses: data.verses });
    } catch (e) {
      setActiveVerseModal({ reference, text: "Could not load verse text right now. Please check your connection." });
    }
  };



  // Process text for highlights AND bible verses
  const renderHighlightedText = (text: string) => {
    if (!text) return text;

    // 1. First split by Bible verses
    const books = [
      "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth",
      "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah",
      "Esther", "Job", "Psalm", "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon", "Isaiah", "Jeremiah",
      "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos", "Obadiah", "Jonah", "Micah", "Nahum",
      "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi",
      "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians", "2 Corinthians", "Galatians",
      "Ephesians", "Philippians", "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy",
      "Titus", "Philemon", "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation"
    ];
    const verseRegex = new RegExp(`(\\b(?:${books.join('|')})\\s+\\d{1,3}(?::\\d{1,3})?(?:\\s*[-–—]\\s*\\d{1,3}(?::\\d{1,3})?)?\\b)`, 'gi');
    
    const initialParts = text.split(verseRegex);

    // 2. Map through parts and apply user highlights
    return initialParts.map((part, index) => {
      // Is this part a bible verse?
      if (verseRegex.test(part)) {
        verseRegex.lastIndex = 0;
        
        // Check if the verse reference is highlighted (either exactly or contained in a selection)
        const isMatched = highlights.some(h => h.toLowerCase() === part.toLowerCase() || h.toLowerCase().includes(part.toLowerCase()));
        
        const buttonEl = (
          <button
            key={`verse-${index}`}
            onClick={() => handleVerseClick(part)}
            className="text-[#c9a96e] hover:text-[#e8d5a5] underline decoration-[#c9a96e]/30 underline-offset-2 transition-colors cursor-pointer inline font-medium"
            title="Read Verse"
          >
            {part}
          </button>
        );

        if (isMatched) {
          const matchedHighlight = highlights.find(h => h.toLowerCase() === part.toLowerCase() || h.toLowerCase().includes(part.toLowerCase())) || part;
          const hlKey = `verse-hl-${index}`;
          const isActive = activeHighlightKey === hlKey;
          return (
            <mark
              key={hlKey}
              onClick={(e) => { e.stopPropagation(); setActiveHighlightKey(isActive ? null : hlKey); }}
              className="bg-[#c9a96e]/25 dark:bg-[#c9a96e]/35 text-inherit px-0.5 rounded-[2px] transition-all relative group inline-block cursor-pointer"
            >
              {buttonEl}
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  removeHighlight(matchedHighlight);
                  setActiveHighlightKey(null);
                }}
                className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 ${isActive ? 'flex' : 'hidden group-hover:flex'} items-center gap-1 bg-[#1a1612] dark:bg-[#faf8f4] text-[#faf8f4] dark:text-[#1a1612] text-[9px] uppercase tracking-wider font-sans font-semibold px-2 py-0.5 rounded-sm shadow-md cursor-pointer hover:bg-[#b25b49] hover:text-white dark:hover:bg-[#d38b7c] dark:hover:text-[#1a1612] transition-colors z-30 whitespace-nowrap select-none`}
              >
                Remove
              </span>
            </mark>
          );
        }
        return buttonEl;
      }

      // If no highlights, just return part
      if (highlights.length === 0) return renderTextWithNotes(part);

      // Split into matched / unmatched segments (word-boundary aware). See
      // lib/text/highlight.ts for the tokenizer and its tests.
      const segments = tokenizeHighlights(part, highlights);

      if (segments.length === 0) return renderTextWithNotes(part);

      return (
        <React.Fragment key={`part-hl-group-${index}`}>
          {segments.map((seg, hlIndex) => {
            if (seg.matched) {
              const hp = seg.text;
              const hlKey = `hl-${index}-${hlIndex}`;
              const isActive = activeHighlightKey === hlKey;
              return (
                <mark
                  key={hlKey}
                  onClick={(e) => { e.stopPropagation(); setActiveHighlightKey(isActive ? null : hlKey); }}
                  className="bg-[#c9a96e]/25 dark:bg-[#c9a96e]/35 text-inherit px-0.5 rounded-[2px] transition-all relative group inline cursor-pointer"
                >
                  {hp}
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      removeHighlight(hp);
                      setActiveHighlightKey(null);
                    }}
                    className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 ${isActive ? 'flex' : 'hidden group-hover:flex'} items-center gap-1 bg-[#1a1612] dark:bg-[#faf8f4] text-[#faf8f4] dark:text-[#1a1612] text-[9px] uppercase tracking-wider font-sans font-semibold px-2 py-0.5 rounded-sm shadow-md cursor-pointer hover:bg-[#b25b49] hover:text-white dark:hover:bg-[#d38b7c] dark:hover:text-[#1a1612] transition-colors z-30 whitespace-nowrap select-none`}
                  >
                    Remove
                  </span>
                </mark>
              );
            }
            return renderTextWithNotes(seg.text);
          })}
        </React.Fragment>
      );
    });
  };

  // Load a devotional (from archive list, calendar, or favorites)
  const selectDevotional = (id: string) => {
    setIsArchiveOpen(false);
    
    // Check if offline and in favorites
    if (isOffline) {
      const fav = favorites.find(f => f.id === id);
      if (fav) {
        setCurrentDevotional(fav);
        return;
      }
    }
    
    // Otherwise, route dynamically (Standard Next.js flow)
    router.push(`/?id=${id}`);
  };

  const formattedDate = formatLongDate(currentDevotional.createdTime);

  // Calendar builder helper
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year: number, month: number) => {
    return new Date(year, month, 1).getDay();
  };

  const renderCalendar = () => {
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();
    
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    
    const days = [];
    // Empty cells for alignment
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-8 w-8" />);
    }
    
    // Create mapping of devotionals for the current month/year
    const devotionalDateMap = new Map<string, string>();
    devotionalsList.forEach(dev => {
      const d = new Date(dev.createdTime);
      if (d.getFullYear() === year && d.getMonth() === month) {
        devotionalDateMap.set(d.getDate().toString(), dev.id);
      }
    });

    for (let day = 1; day <= daysInMonth; day++) {
      const dayStr = day.toString();
      const hasDevotional = devotionalDateMap.has(dayStr);
      const devId = devotionalDateMap.get(dayStr);
      
      const isSavedOffline = favorites.some(f => f.id === devId);
      const isSelectable = hasDevotional && (!isOffline || isSavedOffline);
      
      const isSelected = new Date(currentDevotional.createdTime).getDate() === day &&
                         new Date(currentDevotional.createdTime).getMonth() === month &&
                         new Date(currentDevotional.createdTime).getFullYear() === year;

      days.push(
        <button
          key={`day-${day}`}
          onClick={() => isSelectable && devId && selectDevotional(devId)}
          disabled={!isSelectable}
          className={`h-8 w-8 text-xs rounded-full flex items-center justify-center font-sans transition-all relative ${
            isSelected 
              ? 'bg-[#c9a96e] text-[#0c0b09] font-semibold' 
              : isSelectable 
                ? 'hover:bg-[#c9a96e]/20 text-[#c9a96e] font-semibold cursor-pointer border border-[#c9a96e]/30' 
                : 'text-gray-400 dark:text-[#c4b8a8]/40 cursor-default'
          }`}
        >
          {day}
          {hasDevotional && !isSelected && (
            <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#c9a96e]" />
          )}
        </button>
      );
    }

    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-sans text-[#8a7f72] dark:text-[#a49888] font-semibold uppercase tracking-wider">
            {monthNames[month]} {year}
          </h4>
          <div className="flex gap-2">
            <button
              onClick={() => setCurrentCalendarDate(new Date(year, month - 1, 1))}
              className="p-1.5 border border-[#e8e3da] dark:border-[#2a2520] hover:bg-[#c9a96e]/5 text-gray-500 rounded-sm"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setCurrentCalendarDate(new Date(year, month + 1, 1))}
              className="p-1.5 border border-[#e8e3da] dark:border-[#2a2520] hover:bg-[#c9a96e]/5 text-gray-500 rounded-sm"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center font-sans text-[10px] text-gray-400 uppercase tracking-widest mb-1">
          <div>Su</div><div>Mo</div><div>Tu</div><div>We</div><div>Th</div><div>Fr</div><div>Sa</div>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {days}
        </div>
      </div>
    );
  };

  // JSON-LD structured data for Google Search rich snippets
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": `${siteUrl}/?id=${currentDevotional.id}`
    },
    "headline": currentDevotional.title,
    "description": currentDevotional.scripture || (currentDevotional.content ? currentDevotional.content.substring(0, 150) + "..." : "Daily Devotional"),
    "datePublished": new Date(currentDevotional.createdTime).toISOString(),
    "dateModified": new Date(currentDevotional.createdTime).toISOString(),
    "author": {
      "@type": "Organization",
      "name": "Living Word NRA"
    },
    "publisher": {
      "@type": "Organization",
      "name": "Living Word NRA",
      "logo": {
        "@type": "ImageObject",
        "url": `${siteUrl}/api/og?title=${encodeURIComponent(currentDevotional.title)}`
      }
    },
    "articleBody": currentDevotional.content
  };

  return (
    <AudioPlayerProvider devotionalId={currentDevotional.id}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Scroll Progress Bar */}
      <div 
        className="fixed top-0 left-0 h-[3px] bg-[#c9a96e] z-[100] transition-all duration-75 ease-out" 
        style={{ width: `${scrollProgress}%` }}
      />
      <main className={`min-h-dvh transition-all duration-300 bg-[#faf8f4] dark:bg-[#14120f] text-[#1a1612] dark:text-[#e8e0d0] pb-16 ${
        fontTheme === 'serif' ? 'font-serif' : 'font-sans'
      } ${
        isLookupOpen && isAudioPlayerOpen
          ? 'lg:pr-[704px] xl:pr-[768px]'
          : isLookupOpen
          ? 'lg:pr-80 xl:pr-96'
          : isAudioPlayerOpen
          ? 'lg:pr-96'
          : ''
      }`}>
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
      
      <div 
        className="fixed inset-0 pointer-events-none opacity-[0.025]" 
        style={{
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          backgroundSize: '128px',
        }}
      />

      {/* ── DESKTOP TWO-COLUMN WRAPPER ─────────────────────────────────── */}
      {/* Mobile: single column stack. Desktop (lg+): sidebar + content */}
      <div className="lg:flex lg:min-h-screen lg:max-w-6xl lg:mx-auto relative">

      {/* ══════════════════════════════════════════════════════════════════
          LEFT SIDEBAR — desktop only (hidden on mobile)
          Sticky so it stays in view while user scrolls the article
      ══════════════════════════════════════════════════════════════════ */}
      {/* Sidebar wrapper — animates width to slide in/out smoothly */}
      {/* overflow-hidden on the wrapper clips content cleanly; aside keeps its full width */}
      <div
        className={`hidden lg:block lg:shrink-0 lg:sticky lg:top-0 lg:h-screen overflow-hidden transition-[width] duration-300 ease-in-out ${
          isFocused ? 'w-0' : 'w-72 xl:w-80'
        }`}
      >
      <aside className="flex flex-col w-72 xl:w-80 h-full border-r border-[#e8e3da] dark:border-[#2a2520] bg-[#fdfbf7] dark:bg-[#161411] overflow-y-auto custom-scrollbar px-6 py-8 space-y-6">


        {/* Brand + Focus toggle + Theme/Notification controls in the header */}
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[9px] tracking-[0.3em] uppercase text-[#c9a96e] font-sans">Daily Word</p>
              <div className="text-2xl font-normal leading-tight">
                LWNRA<br /><span className="italic text-[#c9a96e]">Devotionals</span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5 mt-0.5">
              <div className="flex items-center gap-1.5">
                <PushNotificationButton />
                <ThemeToggle />
              </div>
              <button
                onClick={() => setIsFocused(true)}
                className="p-1.5 text-[#c4b8a8] hover:text-[#c9a96e] hover:bg-[#c9a96e]/5 rounded-sm transition-colors"
                title="Focus Mode — hide sidebar"
              >
                <ChevronLeft size={14} />
              </button>
            </div>
          </div>
          {isOffline && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[9px] font-sans font-semibold tracking-wider text-[#c9a96e] border border-[#c9a96e]/20 bg-[#c9a96e]/5 rounded-sm">
              <span className="w-1.5 h-1.5 bg-[#c9a96e] rounded-full animate-pulse" />
              OFFLINE
            </span>
          )}
        </div>

        <div className="h-px bg-gradient-to-r from-[#c9a96e]/20 to-transparent" />

        {/* Date Navigation — desktop */}
        <nav className="space-y-3">
          <p className="text-[9px] tracking-[0.25em] uppercase text-[#8a7f72] font-sans font-semibold">Navigate</p>
          <div className="flex items-center gap-2">
            {hasOlder ? (
              <Link
                href={olderUrl || '#'}
                prefetch={true}
                onClick={(e) => {
                  if (isOffline) {
                    e.preventDefault();
                    const currentIndex = favorites.findIndex(f => f.id === currentDevotional.id);
                    if (currentIndex < favorites.length - 1) setCurrentDevotional(favorites[currentIndex + 1]);
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] text-[#8a7f72] hover:text-[#c9a96e] hover:border-[#c9a96e]/30 hover:bg-[#c9a96e]/5 transition-all text-xs font-sans"
                title="Previous (Older)"
              >
                <ChevronLeft size={13} /> <span>Older</span>
              </Link>
            ) : (
              <span className="flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[#e8e3da]/40 dark:border-[#2a2520]/40 text-[#8a7f72]/30 text-xs font-sans cursor-not-allowed">
                <ChevronLeft size={13} /> <span>Older</span>
              </span>
            )}
            {hasNewer ? (
              <Link
                href={newerUrl || '#'}
                prefetch={true}
                onClick={(e) => {
                  if (isOffline) {
                    e.preventDefault();
                    const currentIndex = favorites.findIndex(f => f.id === currentDevotional.id);
                    if (currentIndex > 0) setCurrentDevotional(favorites[currentIndex - 1]);
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] text-[#8a7f72] hover:text-[#c9a96e] hover:border-[#c9a96e]/30 hover:bg-[#c9a96e]/5 transition-all text-xs font-sans"
                title="Next (Newer)"
              >
                <span>Newer</span> <ChevronRight size={13} />
              </Link>
            ) : (
              <span className="flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[#e8e3da]/40 dark:border-[#2a2520]/40 text-[#8a7f72]/30 text-xs font-sans cursor-not-allowed">
                <span>Newer</span> <ChevronRight size={13} />
              </span>
            )}
          </div>
          <button
            onClick={() => openArchive()}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] hover:border-[#c9a96e]/30 hover:bg-[#c9a96e]/5 transition-all group"
          >
            <div className="text-left">
              <span className="block text-[9px] tracking-[0.25em] uppercase text-[#c9a96e] font-sans mb-0.5 flex items-center gap-1">
                {!newerUrl && !isOffline ? 'Daily Word' : 'Archived Word'}
                <ChevronDown size={8} className="transition-transform group-hover:translate-y-0.5" />
              </span>
              <span className="block text-xs font-sans text-[#8a7f72] dark:text-[#a49888] font-medium">{formattedDate}</span>
            </div>
            <CalendarIcon size={14} className="text-[#c9a96e]/50 group-hover:text-[#c9a96e] transition-colors" />
          </button>
        </nav>

        <div className="h-px bg-gradient-to-r from-[#c9a96e]/20 to-transparent" />

        {/* Toolbar — desktop */}
        <div className="space-y-3">
          <p className="text-[9px] tracking-[0.25em] uppercase text-[#8a7f72] font-sans font-semibold">Tools</p>

          {/* Bible Lookup */}
          <button
            onClick={() => setIsLookupOpen(true)}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] hover:border-[#c9a96e]/30 hover:bg-[#c9a96e]/5 text-[#8a7f72] hover:text-[#c9a96e] transition-all text-xs font-sans font-medium"
            title="Open Scripture Lookup Tool"
          >
            <Search size={13} className="text-[#c9a96e]" />
            <span>Bible Lookup</span>
          </button>

          {/* Appearance Settings Button & Popover */}
          <div className="relative">
            <button
              onClick={() => setIsSettingsOpen(!isSettingsOpen)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] hover:border-[#c9a96e]/30 hover:bg-[#c9a96e]/5 text-[#8a7f72] hover:text-[#c9a96e] transition-all text-xs font-sans font-medium cursor-pointer shadow-xs active:scale-98"
              title="Open Reading Settings"
            >
              <span className="font-serif font-bold text-sm leading-none mr-0.5">Aa</span>
              <span>Appearance</span>
              <ChevronDown size={12} className={`transition-transform duration-200 ${isSettingsOpen ? 'rotate-180' : ''}`} />
            </button>

            {isSettingsOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setIsSettingsOpen(false)} />
                <div className="absolute left-0 bottom-full mb-2 w-64 bg-white dark:bg-[#1a1815] border border-[#e8e3da] dark:border-[#2a2520] p-4 rounded-sm shadow-xl z-30 space-y-4 animate-fade-in">
                  <h3 className="text-[10px] tracking-[0.15em] font-sans font-bold uppercase text-[#c9a96e] border-b border-[#e8e3da]/40 dark:border-[#2a2520]/40 pb-1.5">
                    Reading Settings
                  </h3>

                  {/* Typography Font */}
                  <div className="space-y-1.5">
                    <span className="text-[9px] uppercase tracking-wider text-gray-400 font-sans block">Typography:</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setFontTheme('serif');
                          localStorage.setItem('lwnra_font_theme', 'serif');
                        }}
                        className={`flex-1 py-1.5 text-xs font-serif rounded-sm border transition-all cursor-pointer ${
                          fontTheme === 'serif'
                            ? 'bg-[#c9a96e]/10 border-[#c9a96e]/30 text-[#c9a96e] font-semibold'
                            : 'border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] text-[#8a7f72] hover:text-[#c9a96e]'
                        }`}
                      >
                        Serif
                      </button>
                      <button
                        onClick={() => {
                          setFontTheme('sans');
                          localStorage.setItem('lwnra_font_theme', 'sans');
                        }}
                        className={`flex-1 py-1.5 text-xs font-sans rounded-sm border transition-all cursor-pointer ${
                          fontTheme === 'sans'
                            ? 'bg-[#c9a96e]/10 border-[#c9a96e]/30 text-[#c9a96e] font-semibold'
                            : 'border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] text-[#8a7f72] hover:text-[#c9a96e]'
                        }`}
                      >
                        Sans-Serif
                      </button>
                    </div>
                  </div>

                  {/* Text Size */}
                  <div className="space-y-1.5">
                    <span className="text-[9px] uppercase tracking-wider text-gray-400 font-sans block">Text Size:</span>
                    <div className="flex items-center justify-between p-1.5 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815]">
                      <button onClick={decreaseFontSize} className="text-xs text-[#8a7f72] hover:text-[#c9a96e] font-sans font-bold transition-colors cursor-pointer px-3 py-1" title="Decrease text size">A-</button>
                      <span className="text-xs text-gray-500 font-sans font-medium">{fontSize}px</span>
                      <button onClick={increaseFontSize} className="text-xs text-[#8a7f72] hover:text-[#c9a96e] font-sans font-bold transition-colors cursor-pointer px-3 py-1" title="Increase text size">A+</button>
                    </div>
                  </div>

                  {/* Text Color */}
                  <div className="space-y-1.5">
                    <span className="text-[9px] uppercase tracking-wider text-gray-400 font-sans block">Text Color:</span>
                    <div className="flex items-center justify-between p-1.5 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] gap-2">
                      <button
                        onClick={() => handleTextColorChange('default')}
                        className={`h-5 w-5 rounded-full border transition-all cursor-pointer ${
                          textColorOption === 'default' ? 'ring-2 ring-[#c9a96e] border-transparent scale-110' : 'border-gray-300 dark:border-gray-600'
                        }`}
                        style={{ backgroundColor: isDark ? '#a49888' : '#8a7f72' }}
                        title="Default Charcoal"
                      />
                      <button
                        onClick={() => handleTextColorChange('ebony')}
                        className={`h-5 w-5 rounded-full border transition-all cursor-pointer ${
                          textColorOption === 'ebony' ? 'ring-2 ring-[#c9a96e] border-transparent scale-110' : 'border-gray-300 dark:border-gray-600'
                        }`}
                        style={{ backgroundColor: isDark ? '#f8f5ee' : '#1a1612' }}
                        title="Ebony Black"
                      />
                      <button
                        onClick={() => handleTextColorChange('brown')}
                        className={`h-5 w-5 rounded-full border transition-all cursor-pointer ${
                          textColorOption === 'brown' ? 'ring-2 ring-[#c9a96e] border-transparent scale-110' : 'border-gray-300 dark:border-gray-600'
                        }`}
                        style={{ backgroundColor: isDark ? '#dfc8b3' : '#614124' }}
                        title="Espresso Brown"
                      />
                      <button
                        onClick={() => handleTextColorChange('green')}
                        className={`h-5 w-5 rounded-full border transition-all cursor-pointer ${
                          textColorOption === 'green' ? 'ring-2 ring-[#c9a96e] border-transparent scale-110' : 'border-gray-300 dark:border-gray-600'
                        }`}
                        style={{ backgroundColor: isDark ? '#b8c6be' : '#224732' }}
                        title="Forest Sage"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Bookmark + Share — desktop sidebar */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleFavorite}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-sm border text-xs font-sans font-medium transition-all cursor-pointer ${
                isFavorite
                  ? 'bg-[#c9a96e]/10 border-[#c9a96e]/30 text-[#c9a96e]'
                  : 'border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] text-[#8a7f72] hover:text-[#c9a96e] hover:border-[#c9a96e]/30 hover:bg-[#c9a96e]/5'
              }`}
              title={isFavorite ? 'Saved' : 'Save'}
            >
              <Heart size={13} fill={isFavorite ? '#c9a96e' : 'transparent'} className={isFavorite ? 'animate-pulse' : ''} />
              {isFavorite ? 'Saved' : 'Save'}
            </button>
            <button
              onClick={handleShare}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] text-[#8a7f72] hover:text-[#c9a96e] hover:border-[#c9a96e]/30 hover:bg-[#c9a96e]/5 text-xs font-sans font-medium transition-all cursor-pointer"
              title="Share Devotional"
            >
              <Share2 size={13} /> Share
            </button>
          </div>
        </div>

        <div className="h-px bg-gradient-to-r from-[#c9a96e]/20 to-transparent" />

        {/* Announcement — sidebar (desktop only) */}
        {announcementActive && announcementText && !isAnnouncementDismissed && (
          <div className="relative p-3 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815]">
            <p className="text-[9px] tracking-[0.2em] uppercase text-[#c9a96e] font-sans mb-1">Announcement</p>
            <p className="text-[11px] font-sans leading-relaxed text-[#5a5550] dark:text-[#a49888] pr-4">
              {announcementText}
            </p>
            <button
              onClick={handleDismissBanner}
              className="absolute right-2 top-2 p-1 text-[#c4b8a8] hover:text-[#c9a96e] rounded-sm transition-colors"
              title="Dismiss"
            >
              <X size={11} />
            </button>
          </div>
        )}


        {/* Spacer to push footer down */}
        <div className="flex-1" />

        {/* Sidebar Footer */}
        <div className="space-y-3 pt-4 border-t border-[#e8e3da]/50 dark:border-[#2a2520]/50">
          <div className="flex items-center gap-4">
            <a href="https://www.facebook.com/lwnra" target="_blank" rel="noopener noreferrer" className="text-[10px] font-sans uppercase tracking-widest text-[#8a7f72] hover:text-[#c9a96e] transition-colors">FB</a>
            <a href="https://www.instagram.com/livingwordnra/" target="_blank" rel="noopener noreferrer" className="text-[10px] font-sans uppercase tracking-widest text-[#8a7f72] hover:text-[#c9a96e] transition-colors">IG</a>
            <a href="https://livingwordnra.com/" target="_blank" rel="noopener noreferrer" className="text-[10px] font-sans uppercase tracking-widest text-[#8a7f72] hover:text-[#c9a96e] transition-colors">Web</a>
            {!isStandalone && (
              <button
                onClick={triggerInstall}
                className="text-[10px] font-sans uppercase tracking-widest text-[#c9a96e] hover:text-[#b09158] transition-colors cursor-pointer font-medium"
              >
                Install
              </button>
            )}
          </div>
          <p className="text-[8px] font-sans tracking-[0.15em] uppercase text-[#c4b8a8] dark:text-[#c4b8a8] leading-relaxed">
            © {new Date().getFullYear()} Living Word NRA
          </p>
        </div>
      </aside>
      </div> {/* end sidebar wrapper */}

      {/* Focus-mode re-open tab — slides in from left when sidebar is hidden */}
      <button
        onClick={() => setIsFocused(false)}
        className={`hidden lg:flex fixed left-0 top-1/2 -translate-y-1/2 z-50 flex-col items-center gap-1 px-1.5 py-3 bg-[#fdfbf7] dark:bg-[#161411] border border-l-0 border-[#e8e3da] dark:border-[#2a2520] rounded-r-sm text-[#c9a96e]/60 hover:text-[#c9a96e] transition-all duration-200 shadow-sm ${
          isFocused ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        title="Show Sidebar"
      >
        <ChevronRight size={12} />
      </button>

      {/* ══════════════════════════════════════════════════════════════════
          MAIN CONTENT COLUMN (mobile: full width, desktop: flex-1)
      ══════════════════════════════════════════════════════════════════ */}
      <div className="lg:flex-1 lg:min-w-0 transition-all duration-300">

      {/* ── MOBILE-ONLY content area (hidden on lg+, replaced by sidebar) */}
      {/* All content below here stays as-is for mobile */}
      <div className="max-w-xl mx-auto px-4 sm:px-5 py-8 sm:py-10 space-y-6 sm:space-y-8 relative lg:max-w-none lg:px-8 xl:px-12 lg:py-10">
        {/* Mobile header — hidden on desktop (sidebar takes over) */}
        <header className="flex items-start justify-between lg:hidden">
          <div className="space-y-1">
            <p className="text-[9px] tracking-[0.3em] uppercase text-[#c9a96e] font-sans">Daily Word</p>
            <div className="text-2xl font-normal leading-tight">
              LWNRA<br /><span className="italic text-[#c9a96e]">Devotionals</span>
            </div>
          </div>
          <div className="flex items-center gap-3 mt-1">
            {isOffline && (
              <span className="flex items-center gap-1.5 px-2.5 py-1 text-[9px] font-sans font-semibold tracking-wider text-[#c9a96e] border border-[#c9a96e]/20 bg-[#c9a96e]/5 rounded-sm">
                <span className="w-1.5 h-1.5 bg-[#c9a96e] rounded-full animate-pulse" />
                OFFLINE
              </span>
            )}
            <PushNotificationButton />
            <ThemeToggle />
          </div>
        </header>


        {/* Mobile nav — hidden on desktop (sidebar replaces this) */}
        <nav className="flex items-center justify-between px-2 py-2 rounded-sm border border-[#e8e3da] dark:border-[#3a3530] bg-white dark:bg-[#1a1815] shadow-sm lg:hidden">
          {hasOlder ? (
            <Link 
              href={olderUrl || '#'} 
              prefetch={true} 
              onClick={(e) => {
                if (isOffline) {
                  e.preventDefault();
                  const currentIndex = favorites.findIndex(f => f.id === currentDevotional.id);
                  if (currentIndex < favorites.length - 1) {
                    setCurrentDevotional(favorites[currentIndex + 1]);
                  }
                }
              }}
              className="p-4 rounded-sm hover:bg-[#c9a96e]/5 transition-colors text-[#8a7f72] dark:text-[#a49888]"
              title="Previous (Older)"
            >
              <ChevronLeft size={20} />
            </Link>
          ) : (
            <div className="p-4 opacity-10 cursor-not-allowed" title="No older devotionals">
              <ChevronLeft size={20} />
            </div>
          )}

          <button
            onClick={() => openArchive()}
            className="text-center py-1 px-4 cursor-pointer hover:bg-[#c9a96e]/5 rounded-sm transition-all duration-300 group"
          >
            <span className="block text-[9px] tracking-[0.25em] uppercase text-[#c9a96e] font-sans mb-0.5 flex items-center justify-center gap-1">
              {!newerUrl && !isOffline ? "Daily Word" : "Archived Word"}
              <ChevronDown size={8} className="transition-transform group-hover:translate-y-0.5" />
            </span>
            <span className="block text-xs font-sans text-[#8a7f72] dark:text-[#a49888] font-medium">{formattedDate}</span>
          </button>

          {hasNewer ? (
            <Link 
              href={newerUrl || '#'} 
              prefetch={true} 
              onClick={(e) => {
                if (isOffline) {
                  e.preventDefault();
                  const currentIndex = favorites.findIndex(f => f.id === currentDevotional.id);
                  if (currentIndex > 0) {
                    setCurrentDevotional(favorites[currentIndex - 1]);
                  }
                }
              }}
              className="p-4 rounded-sm hover:bg-[#c9a96e]/5 transition-colors text-[#8a7f72] dark:text-[#a49888]"
              title="Next (Newer)"
            >
              <ChevronRight size={20} />
            </Link>
          ) : (
            <div className="p-4 opacity-10 cursor-not-allowed" title="No newer devotionals">
              <ChevronRight size={20} />
            </div>
          )}
        </nav>

        {/* ── Custom Unified Toolbar Container — Mobile only (hidden on desktop sidebar) ── */}
        <div className="flex items-center justify-between gap-2 p-2 bg-[#faf8f4] dark:bg-[#161411] border border-[#e8e3da] dark:border-[#2a2520] rounded-sm shadow-xs mb-4 lg:hidden">
          {/* Bible Lookup Modal Button */}
          <button
            onClick={() => setIsLookupOpen(true)}
            className="flex items-center gap-1.5 h-11 px-3 bg-white dark:bg-[#1a1815] text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] hover:border-[#c9a96e]/40 hover:bg-[#c9a96e]/5 border border-[#e8e3da] dark:border-[#3a3530] rounded-sm text-xs font-sans font-semibold transition-all cursor-pointer shadow-xs active:scale-98"
            title="Open Scripture Lookup Tool"
          >
            <Search size={13} className="text-[#c9a96e]" />
            <span className="hidden min-[375px]:inline">Lookup</span>
          </button>

          <div className="flex items-center gap-1.5">
            {/* Appearance settings modal toggle */}
            <button
              onClick={() => setIsSettingsOpen(!isSettingsOpen)}
              className={`flex items-center justify-center h-11 w-11 bg-white dark:bg-[#1a1815] border transition-all cursor-pointer active:scale-98 rounded-sm ${
                isSettingsOpen
                  ? 'bg-[#c9a96e]/10 border-[#c9a96e]/30 text-[#c9a96e]'
                  : 'border-[#e8e3da] dark:border-[#3a3530] text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e]'
              }`}
              title="Appearance Settings"
            >
              <span className="font-serif font-bold text-xs">Aa</span>
            </button>

            {/* Bookmark */}
            <button
              onClick={toggleFavorite}
              className={`flex items-center justify-center h-11 w-11 bg-white dark:bg-[#1a1815] border transition-all cursor-pointer active:scale-98 rounded-sm ${
                isFavorite
                  ? 'bg-[#c9a96e]/10 border-[#c9a96e]/30 text-[#c9a96e]'
                  : 'border-[#e8e3da] dark:border-[#3a3530] text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] hover:border-[#c9a96e]/40 hover:bg-[#c9a96e]/5'
              }`}
              title={isFavorite ? "Saved" : "Save"}
            >
              <Heart size={14} fill={isFavorite ? GOLD : 'transparent'} className={isFavorite ? 'animate-pulse' : ''} />
            </button>

            {/* Share */}
            <button
              onClick={handleShare}
              className="flex items-center justify-center h-11 w-11 bg-white dark:bg-[#1a1815] border border-[#e8e3da] dark:border-[#3a3530] rounded-sm text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] hover:border-[#c9a96e]/40 hover:bg-[#c9a96e]/5 transition-all cursor-pointer active:scale-98"
              title="Share Devotional"
            >
              <Share2 size={14} />
            </button>
          </div>
        </div>

        {/* ── Main Devotional Content ──────────────────────────────────── */}
        <article 
          key={currentDevotional.id}
          onMouseUp={handleTextSelection}
          onKeyUp={handleTextSelection}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={`rounded-sm overflow-hidden border border-[#e8e3da] dark:border-[#3a3530] bg-white dark:bg-[#1a1815] shadow-md relative ${
            swipeDir === 'left'
              ? 'animate-swipe-exit-left'
              : swipeDir === 'right'
              ? 'animate-swipe-exit-right'
              : 'animate-fade-in-up'
          }`}
        >
          <div className="h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <div className="px-6 py-8 space-y-8">
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-1.5 min-w-0">
                <p className="text-[9px] tracking-[0.25em] uppercase text-[#c9a96e]/70 font-sans">Reflections of Grace</p>
                <h1 className="text-2xl font-normal leading-snug italic">{currentDevotional.title}</h1>
              </div>
              <div className="mt-1 flex-shrink-0">
                <ReaderPlayButton />
              </div>
            </div>

            {currentDevotional.scripture && (
              <section>
                <div className="mb-4">
                  <SectionLabel icon={<BookOpen size={13} />} label="Scripture" />
                </div>
                
                <div className="flex items-center justify-between gap-4 mb-4">
                  {/* Aligned Scripture Reference */}
                  <p data-region="verse" className="text-base text-[#c9a96e] highlightable-content" style={{ fontSize: `${Math.max(14, fontSize)}px` }}>
                    {cachedTranslations.find(t => t.translation === activeTranslation)?.reference || currentDevotional.scripture}
                  </p>
                  
                  {/* Custom Translation Dropdown */}
                  {cachedTranslations.length > 0 && (
                    <div className="relative">
                      <button
                        onClick={() => setIsTranslationDropdownOpen(!isTranslationDropdownOpen)}
                        className="flex items-center justify-between w-[100px] bg-[#f5f0e8] dark:bg-[#1a1815] text-[#a49888] dark:text-[#a49888] border border-[#e8e3da] dark:border-[#3a3530] rounded-sm py-1.5 px-3 text-xs font-sans tracking-wider transition-colors hover:text-[#c9a96e] focus:outline-none"
                      >
                        <span>{activeTranslation}</span>
                        <ChevronDown size={14} className={`transition-transform duration-200 ${isTranslationDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Dropdown Menu */}
                      {isTranslationDropdownOpen && (
                        <>
                          <div 
                            className="fixed inset-0 z-10"
                            onClick={() => setIsTranslationDropdownOpen(false)}
                          />
                          <div className="absolute right-0 mt-1 w-[100px] bg-white dark:bg-[#1a1815] border border-[#e8e3da] dark:border-[#3a3530] rounded-sm shadow-lg z-20 overflow-hidden">
                            {TRANSLATION_ORDER.map(t => {
                              if (!cachedTranslations.some(ct => ct.translation === t)) {
                                return null;
                              }
                              return (
                                <button
                                  key={t}
                                  onClick={() => {
                                    handleTranslationChange(t);
                                    setIsTranslationDropdownOpen(false);
                                  }}
                                  className={`w-full text-left px-3 py-2 text-xs font-sans tracking-wider transition-colors ${
                                    activeTranslation === t
                                      ? 'bg-[#f5f0e8] dark:bg-[#1a1815] text-[#c9a96e]'
                                      : 'text-[#a49888] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#c9a96e]'
                                  }`}
                                >
                                  {t}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="transition-opacity duration-300">
                  {/* Verses Text - Bible Page Style */}
                  <div
                    data-region="verse"
                    className={`leading-relaxed pl-4 border-l-2 border-[#c9a96e]/30 bg-[#f5f0e8] dark:bg-[#1a1815] p-4 rounded-sm highlightable-content transition-all duration-200 ${TEXT_COLORS[textColorOption].light} ${TEXT_COLORS[textColorOption].dark}`}
                    style={{ fontSize: `${Math.max(12, fontSize - 1)}px` }}
                  >
                    {(() => {
                      const activeVerseText = cachedTranslations.find(t => t.translation === activeTranslation)?.verseText?.trim();

                      // No usable verse text — show a graceful fallback instead of
                      // rendering blank (e.g. the reference failed to scrape).
                      if (!activeVerseText) {
                        return (
                          <div className="flex items-start gap-2.5 py-1 text-[#8a7f72] dark:text-[#a49888]" data-region="verse">
                            <AlertCircle size={16} className="text-[#c9a96e] mt-0.5 flex-shrink-0" />
                            <div className="font-sans not-italic">
                              <p className="text-sm font-medium text-[#5a5550] dark:text-[#c9b896]">We couldn&rsquo;t load this passage right now</p>
                              <p className="text-xs mt-0.5 leading-relaxed">
                                The scripture for <span className="text-[#c9a96e]">{currentDevotional.scripture}</span> isn&rsquo;t available
                                {cachedTranslations.length > 0 ? ` in ${activeTranslation}` : ''}. Please check back soon or try another translation.
                              </p>
                            </div>
                          </div>
                        );
                      }

                      return activeVerseText.split('\n').map((v, i) => {
                        // Extract verse number and text
                        const match = v.match(/^(\d+)\s+(.*)$/);
                        if (match) {
                          const [, verseNum, verseText] = match;
                          return (
                            <span key={i} className="mr-1.5 inline">
                              <sup className="text-[#c9a96e] font-semibold mr-0.5" style={{ fontSize: '0.7em' }}>{verseNum}</sup>
                              {renderHighlightedText(verseText)}
                            </span>
                          );
                        }
                        return (
                          <div key={i} className="mt-1.5 mb-0.5 pl-3 border-l-2 border-[#c9a96e]/20 ml-1">
                            {renderHighlightedText(v)}
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </section>
            )}

            {currentDevotional.reflectionQuestions && currentDevotional.reflectionQuestions.length > 0 && (

              <section>
                <SectionLabel icon={<HelpCircle size={13} />} label="Reflect" />
                <ol className="space-y-3">
                  {currentDevotional.reflectionQuestions.map((q, i) => (
                    <li key={i} 
                        className={`leading-relaxed flex gap-3 transition-all ${TEXT_COLORS[textColorOption].light} ${TEXT_COLORS[textColorOption].dark}`}
                        style={{ fontSize: `${Math.max(12, fontSize - 1)}px` }}
                    >
                      <span className="text-[10px] w-4 text-right text-[#c9a96e] font-sans opacity-70">{i + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <section>
              <SectionLabel icon={<BookText size={13} />} label="Exposition" />
              <div
                data-region="exposition"
                className={`leading-[1.9] space-y-4 whitespace-pre-line transition-all duration-200 highlightable-content ${TEXT_COLORS[textColorOption].light} ${TEXT_COLORS[textColorOption].dark}`}
                style={{ fontSize: `${fontSize}px` }}
              >
                {renderHighlightedText(currentDevotional.content)}
              </div>
            </section>

            <section>
              <SectionLabel icon={<Sparkles size={13} />} label="Prayer" />
              <blockquote 
                className={`px-5 py-4 border border-[#e8e3da] dark:border-[#3a3530] border-l-2 border-l-[#c9a96e]/70 bg-[#fdf8ef] dark:bg-[#161411] italic rounded-sm transition-all duration-200 ${TEXT_COLORS[textColorOption].light} ${TEXT_COLORS[textColorOption].dark}`}
                style={{ fontSize: `${fontSize}px` }}
              >
                &ldquo;{currentDevotional.prayer}&rdquo;
              </blockquote>
            </section>
          </div>

          <div className="h-px bg-[#e8e3da] dark:bg-[#1e1c18]" />
          <div className="px-6 py-3 flex items-center justify-between bg-[#f5f0e8] dark:bg-[#161411]">
            <p className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#c4b8a8] dark:text-[#c4b8a8]">
              LWNRA · Daily Word {streak > 0 && `· Streak: ${streak} days`}
            </p>
            <div className="flex items-center gap-3">
              {currentDevotional.permalinkUrl && (
                <a
                  href={currentDevotional.permalinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-[9px] tracking-[0.15em] uppercase font-sans text-[#c4b8a8] hover:text-[#c9a96e] transition-colors"
                  title="Read original post on Facebook"
                >
                  <span className="sm:hidden">FB</span>
                  <span className="hidden sm:inline">View on Facebook</span>
                </a>
              )}
              <Cross size={8} color={GOLD} opacity={0.3} />
            </div>
          </div>
        </article>

        {/* Announcement Banner — mobile only (desktop shows in sidebar) */}
        {announcementActive && announcementText && !isAnnouncementDismissed && (
          <div className="lg:hidden p-5 sm:p-6 border border-[#e8e3da] dark:border-[#3a3530] bg-[#fdfbf7] dark:bg-[#1a1815] shadow-sm rounded-sm flex items-start gap-4 relative animate-fade-in">
            <Info size={18} className="text-[#c9a96e] flex-shrink-0 mt-0.5" />
            <div className="flex-1 pr-6">
              <p className="text-[10px] tracking-[0.25em] uppercase text-[#c9a96e] font-sans mb-1.5">Announcement</p>
              <p className="text-sm font-sans leading-relaxed text-[#5a5550] dark:text-[#a49888]">
                {announcementText}
              </p>
            </div>
            <button
              onClick={handleDismissBanner}
              className="absolute right-4 top-4 p-1.5 text-[#8a7f72] hover:bg-[#e8e3da] dark:hover:bg-[#2a2520] hover:text-[#c9a96e] rounded-sm transition-colors"
              title="Dismiss Announcement"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Footer Socials — mobile only */}
        <footer className="pt-4 border-t border-[#e8e3da]/40 dark:border-[#3a3530]/40 flex flex-col items-center gap-3 text-center lg:hidden">
          <div className="flex items-center gap-4 sm:gap-6 flex-wrap justify-center">
            <a 
              href="https://www.facebook.com/lwnra" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs font-sans uppercase tracking-widest text-[#8a7f72] hover:text-[#c9a96e] transition-colors"
            >
              Facebook
            </a>
            <span className="w-1 h-1 rounded-full bg-[#c9a96e]/40" />
            <a 
              href="https://www.instagram.com/livingwordnra/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs font-sans uppercase tracking-widest text-[#8a7f72] hover:text-[#c9a96e] transition-colors"
            >
              Instagram
            </a>
            <span className="w-1.5 h-1.5 rounded-full bg-[#c9a96e]/40" />
            <a 
              href="https://livingwordnra.com/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs font-sans uppercase tracking-widest text-[#8a7f72] hover:text-[#c9a96e] transition-colors"
            >
              Website
            </a>
            {!isStandalone && (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-[#c9a96e]/40" />
                <button
                  onClick={triggerInstall}
                  className="text-xs font-sans uppercase tracking-widest text-[#c9a96e] hover:text-[#b09158] transition-colors cursor-pointer font-medium"
                >
                  Install App
                </button>
              </>
            )}
          </div>
          <p className="text-[9px] font-sans tracking-[0.2em] uppercase text-[#c4b8a8] dark:text-[#c4b8a8]">
            © {new Date().getFullYear()} Living Word NRA. All rights reserved.
          </p>
        </footer>
      </div>
      </div> {/* end lg:flex-1 content column */}
      </div> {/* end lg:flex two-column wrapper */}

    </main>


    {/* ── ARCHIVE EXPLORER — slides from left on desktop, slides up on mobile ── */}
    <>
      {/* Backdrop — rendered only while mounted */}
      {isArchiveOpen && (
        <div
          className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
            isArchiveVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          onClick={closeArchive}
        />
      )}

      {/* Panel */}
      {isArchiveOpen && (
        <div
          className={`fixed z-50 flex flex-col bg-[#faf8f4] dark:bg-[#161411] shadow-2xl
            transition-all duration-[340ms] ease-[cubic-bezier(0.32,0.72,0,1)]
            /* Mobile: bottom sheet — full width, slides up from bottom */
            bottom-0 left-0 right-0 max-h-[88vh] rounded-t-xl border-t border-[#e8e3da] dark:border-[#2a2520]
            /* Desktop override: left side panel — full height, slides in from left */
            lg:bottom-auto lg:inset-y-0 lg:left-0 lg:right-auto lg:w-80 xl:w-96 lg:max-h-none
            lg:rounded-none lg:border-t-0 lg:border-r lg:border-[#e8e3da] dark:lg:border-[#2a2520]
            ${
              isArchiveVisible
                ? 'translate-y-0 lg:translate-y-0 lg:translate-x-0 opacity-100'
                : 'translate-y-full lg:translate-y-0 lg:-translate-x-full opacity-0'
            }
          `}
        >

          <header className="flex items-center justify-between px-5 py-4 border-b border-[#e8e3da] dark:border-[#3a3530] shrink-0">
            <div className="space-y-0.5">
              <p className="text-[8px] tracking-[0.25em] uppercase text-[#c9a96e] font-sans">Explorer</p>
              <h3 className="text-lg font-normal font-sans">Devotional Archive</h3>
            </div>
            <button
              onClick={closeArchive}
              className="p-1 hover:bg-[#c9a96e]/10 text-gray-500 rounded-sm transition-colors"
            >
              <X size={18} />
            </button>
          </header>

          {/* Tabs */}
          <div className="flex border-b border-[#e8e3da] dark:border-[#3a3530] font-sans text-xs shrink-0">
            <button
              onClick={() => setArchiveTab('list')}
              className={`flex-1 py-3 text-center border-b-2 transition-all ${
                archiveTab === 'list'
                  ? 'border-[#c9a96e] text-[#c9a96e] font-semibold bg-[#c9a96e]/5'
                  : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              All Posts
            </button>
            <button
              onClick={() => setArchiveTab('calendar')}
              className={`flex-1 py-3 text-center border-b-2 transition-all ${
                archiveTab === 'calendar'
                  ? 'border-[#c9a96e] text-[#c9a96e] font-semibold bg-[#c9a96e]/5'
                  : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              Calendar
            </button>
            <button
              onClick={() => setArchiveTab('favorites')}
              className={`flex-1 py-3 text-center border-b-2 transition-all flex items-center justify-center gap-1.5 ${
                archiveTab === 'favorites'
                  ? 'border-[#c9a96e] text-[#c9a96e] font-semibold bg-[#c9a96e]/5'
                  : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              <Heart size={11} fill={archiveTab === 'favorites' ? GOLD : 'transparent'} />
              Saved ({favorites.length})
            </button>
          </div>

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
            {archiveTab === 'list' && (
              <div className="space-y-4">
                {isLoadingArchive ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-3">
                    <div className="w-6 h-6 border-2 border-[#c9a96e] border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs text-gray-400 italic">Loading archive...</p>
                  </div>
                ) : devotionalsList.length === 0 ? (
                  <p className="text-sm italic text-gray-400 text-center py-8">No devotionals archived yet.</p>
                ) : (() => {
                  const query = archiveSearch.trim().toLowerCase();
                  const filtered = query
                    ? devotionalsList.filter(dev => {
                        const monthYear = formatMonthYear(dev.createdTime).toLowerCase();
                        return dev.title.toLowerCase().includes(query) || monthYear.includes(query);
                      })
                    : devotionalsList;

                  return (
                    <>
                      {/* Search */}
                      <div className="relative">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a7f72] dark:text-[#6a6258] pointer-events-none" />
                        <input
                          type="text"
                          value={archiveSearch}
                          onChange={(e) => setArchiveSearch(e.target.value)}
                          placeholder="Search by title or month..."
                          className="w-full pl-9 pr-8 py-2 text-sm font-sans rounded-sm bg-[#f5f0e8] dark:bg-[#1a1815] text-[#1a1612] dark:text-[#e8e0d0] placeholder-[#a49888] dark:placeholder-[#5a5550] border border-[#e8e3da] dark:border-[#2a2520] focus:outline-none focus:border-[#c9a96e]/50"
                        />
                        {archiveSearch && (
                          <button
                            onClick={() => setArchiveSearch('')}
                            aria-label="Clear search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a7f72] hover:text-[#c9a96e] transition-colors"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      {filtered.length === 0 ? (
                        <p className="text-sm italic text-gray-400 text-center py-8">
                          No devotionals match &ldquo;{archiveSearch.trim()}&rdquo;.
                        </p>
                      ) : (
                        Object.entries(
                          filtered.reduce((acc, dev) => {
                            const groupKey = formatMonthYear(dev.createdTime);
                            if (!acc[groupKey]) acc[groupKey] = [];
                            acc[groupKey].push(dev);
                            return acc;
                          }, {} as Record<string, CompactDevotional[]>)
                        ).map(([group, list]) => (
                    <div key={group} className="space-y-2">
                      <h4 className="text-[10px] tracking-[0.2em] font-sans font-semibold uppercase text-[#c9a96e] border-b border-[#e8e3da]/40 dark:border-[#2a2520]/40 pb-1">
                        {group}
                      </h4>
                      <div className="space-y-1">
                        {list.map(dev => {
                          const dateStr = new Date(dev.createdTime).toLocaleDateString('en-PH', {
                            day: '2-digit', weekday: 'short', timeZone: 'Asia/Manila'
                          });
                          const isSavedOffline = favorites.some(f => f.id === dev.id);
                          const isDisabled = isOffline && !isSavedOffline;
                          return (
                            <button
                              key={dev.id}
                              onClick={() => !isDisabled && selectDevotional(dev.id)}
                              disabled={isDisabled}
                              className={`w-full text-left py-2 px-2 rounded-sm transition-colors flex items-center justify-between group ${
                                isDisabled
                                  ? 'opacity-40 cursor-not-allowed text-gray-400 dark:text-gray-600'
                                  : 'hover:bg-[#c9a96e]/5 cursor-pointer text-[#1a1612] dark:text-[#e8e0d0]'
                              }`}
                            >
                              <span className="font-sans font-semibold text-xs text-[#8a7f72] dark:text-[#a49888] w-16 flex-shrink-0">
                                {dateStr}
                              </span>
                              <span className={`text-sm truncate flex-1 pl-2 font-serif transition-colors ${
                                isDisabled ? '' : 'group-hover:text-[#c9a96e]'
                              }`}>
                                {dev.title}
                              </span>
                              {readHistory.has(dev.id) && (
                                <span className="ml-1.5 text-[9px] font-sans tracking-wider text-emerald-500/80 uppercase flex-shrink-0">✓ Read</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                        ))
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {archiveTab === 'calendar' && (
              <div className="flex flex-col items-center py-2">
                <div className="w-full max-w-[280px]">
                  {isLoadingArchive ? (
                    <div className="flex flex-col items-center justify-center py-12 space-y-3">
                      <div className="w-6 h-6 border-2 border-[#c9a96e] border-t-transparent rounded-full animate-spin" />
                      <p className="text-xs text-gray-400 italic">Loading calendar...</p>
                    </div>
                  ) : (
                    renderCalendar()
                  )}
                </div>
              </div>
            )}

            {archiveTab === 'favorites' && (
              <div className="space-y-2">
                {favorites.length === 0 ? (
                  <div className="text-center py-8 space-y-2">
                    <Bookmark size={24} className="mx-auto text-gray-300 dark:text-[#6b6560] stroke-1" />
                    <p className="text-sm italic text-gray-400">No devotionals bookmarked yet.</p>
                    <p className="text-xs text-gray-400 leading-relaxed font-sans max-w-xs mx-auto">
                      Tap &ldquo;Save&rdquo; on your favorite devotionals to read them here offline anytime!
                    </p>
                  </div>
                ) : (
                  favorites.map(fav => {
                    const dateStr = new Date(fav.createdTime).toLocaleDateString('en-PH', {
                      month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila'
                    });
                    return (
                      <div
                        key={fav.id}
                        className="flex items-center justify-between py-2 px-2.5 hover:bg-[#c9a96e]/5 border border-[#e8e3da]/40 dark:border-[#2a2520]/40 rounded-sm group transition-all"
                      >
                        <button
                          onClick={() => selectDevotional(fav.id)}
                          className="flex-1 text-left cursor-pointer"
                        >
                          <span className="block text-[10px] font-sans font-semibold text-[#8a7f72] dark:text-[#a49888] tracking-wide mb-0.5">
                            {dateStr}
                          </span>
                          <span className="block text-sm text-[#1a1612] dark:text-[#e8e0d0] font-serif group-hover:text-[#c9a96e] transition-colors leading-snug">
                            {fav.title}
                          </span>
                        </button>
                        <button
                          onClick={() => {
                            const updated = favorites.filter(f => f.id !== fav.id);
                            setFavorites(updated);
                            localStorage.setItem('lwnra_favorites', JSON.stringify(updated));
                          }}
                          className="p-1 text-gray-300 hover:text-[#b25b49] dark:hover:text-[#d38b7c] rounded-sm ml-2 cursor-pointer transition-colors"
                          title="Remove Favorite"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <footer className="p-3 bg-[#f5f0e8] dark:bg-[#12110e] border-t border-[#e8e3da] dark:border-[#3a3530] text-center shrink-0">
            <p className="text-[9px] font-sans text-[#8a7f72] dark:text-[#a49888] tracking-wider uppercase">
              LWNRA Devotionals Archive · Press <kbd className="font-sans bg-[#e8e3da] dark:bg-[#2a2520] px-1 py-0.5 rounded text-[8px]">Esc</kbd> to close
            </p>
          </footer>
        </div>
      )}
    </>
    {selectedText && selectionCoords && (
      <div
        className="fixed z-50 -translate-x-1/2 flex items-center bg-[#faf8f4] dark:bg-[#161411] text-[#8a7f72] dark:text-[#a49888] shadow-xl rounded-sm border border-[#e8e3da] dark:border-[#2a2520] divide-x divide-[#e8e3da] dark:divide-[#2a2520] overflow-hidden"
        style={{ top: `${selectionCoords.top}px`, left: `${selectionCoords.left}px` }}
        // Fire on pointerdown (not click): on touch, tapping a button collapses
        // the selection, which would unmount this toolbar before a click lands.
        // preventDefault keeps the selection alive; pointerdown covers mouse+touch.
      >
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); addHighlight(); }}
          aria-label="Highlight in gold"
          className="flex items-center gap-1.5 px-3.5 py-2.5 hover:bg-[#c9a96e]/5 hover:text-[#c9a96e] text-[11px] font-sans font-medium tracking-wide cursor-pointer transition-colors touch-manipulation"
          title="Highlight selected text"
        >
          <span className="w-2 h-2 rounded-full bg-[#c9a96e]" />
          Highlight
        </button>
        {ENABLE_SHARE_IMAGE && (
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); handleShareImage(); }}
            disabled={isSharingImage}
            className="flex items-center gap-1.5 px-3.5 py-2.5 hover:bg-[#c9a96e]/5 hover:text-[#c9a96e] text-[11px] font-sans font-medium tracking-wide cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-wait touch-manipulation"
            title="Share selection as an image"
          >
            {isSharingImage
              ? <Loader2 size={11} className="text-[#c9a96e] animate-spin" />
              : <ImageIcon size={11} className="text-[#c9a96e]" />}
            Image
          </button>
        )}
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); handleQuickShare(); }}
          className="flex items-center gap-1.5 px-3.5 py-2.5 hover:bg-[#c9a96e]/5 hover:text-[#c9a96e] text-[11px] font-sans font-medium tracking-wide cursor-pointer transition-colors touch-manipulation"
          title="Copy formatted quote to clipboard"
        >
          <Copy size={11} className="text-[#c9a96e]" />
          {copySuccess ? 'Copied!' : 'Copy'}
        </button>
      </div>
    )}

    {/* Verse Modal */}
    {activeVerseModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setActiveVerseModal(null)}>
        <div 
          className="relative w-full max-w-lg bg-[#faf8f4] dark:bg-[#161411] border border-[#e8e3da] dark:border-[#2a2520] shadow-2xl flex flex-col rounded-sm overflow-hidden max-h-[85vh] md:max-h-[80vh]"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-3 border-b border-[#e8e3da] dark:border-[#3a3530] bg-[#f5f0e8] dark:bg-[#1a1815] shrink-0">
            <span className="text-[10px] tracking-[0.25em] uppercase text-[#c9a96e] font-sans font-semibold">
              {activeVerseModal.reference}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => bookmarkVerse(activeVerseModal.reference, activeVerseModal.text || '')}
                aria-label={verseBookmarks.some(b => b.reference === activeVerseModal.reference) ? 'Remove bookmark' : 'Bookmark this verse'}
                className={`p-1.5 rounded transition-colors ${
                  verseBookmarks.some(b => b.reference === activeVerseModal.reference)
                    ? 'text-[#c9a96e]'
                    : 'text-[#5a5550] hover:text-[#c9a96e]'
                }`}
              >
                <Bookmark size={14} />
              </button>
              <button
                onClick={() => setActiveVerseModal(null)}
                className="p-1.5 hover:bg-[#c9a96e]/10 text-[#8a7f72] hover:text-[#c9a96e] rounded-sm transition-colors cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          </div>
          <div className="p-6 overflow-y-auto custom-scrollbar">
            {!activeVerseModal.text ? (
              <div className="flex justify-center py-6">
                <span className="w-6 h-6 border-2 border-[#c9a96e] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : activeVerseModal.verses ? (
              <p className="text-[15px] font-serif leading-relaxed text-[#5a5550] dark:text-[#d4cdbf]">
                {activeVerseModal.verses.map((v, i) => (
                  <span key={`${v.verse}-${i}`} className="mr-1.5 inline">
                    <sup className="text-[#c9a96e] font-semibold mr-0.5 select-none" style={{ fontSize: '0.75em' }}>
                      {v.verse}
                    </sup>
                    {v.text.trim()}{' '}
                  </span>
                ))}
              </p>
            ) : (
              <p className="text-[15px] font-serif leading-relaxed text-[#5a5550] dark:text-[#d4cdbf] whitespace-pre-line">
                {activeVerseModal.text.trim()}
              </p>
            )}
          </div>
        </div>
      </div>
    )}

    {/* Scroll to Top Button */}
    {showScrollTop && (
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className={`fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-40 p-2.5 rounded-sm bg-[#faf8f4]/95 dark:bg-[#161411]/95 border border-[#e8e3da] dark:border-[#2a2520] shadow-md text-[#8a7f72] hover:text-[#c9a96e] hover:bg-[#c9a96e]/5 hover:border-[#c9a96e]/20 transition-all cursor-pointer animate-fade-in ${
          isLookupOpen && isAudioPlayerOpen
            ? 'right-[728px] xl:right-[792px]'
            : isLookupOpen
            ? 'right-[344px] xl:right-[408px]'
            : isAudioPlayerOpen
            ? 'right-[408px]'
            : 'right-6'
        }`}
        title="Scroll to Top"
      >
        <ArrowUp size={15} />
      </button>
    )}

    {/* Verse Bookmark Toast */}
    {showBookmarkToast && (
      <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[120] flex items-center gap-2 px-4 py-2.5 bg-[#1a1815] border border-[#c9a96e]/30 rounded-full text-[12px] font-sans text-[#c9a96e] shadow-xl animate-fade-in pointer-events-none">
        <Bookmark size={12} />
        {showBookmarkToast}
      </div>
    )}

    {/* Share Options Modal */}
    {isShareModalOpen && (
      <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
        {/* Backdrop */}
        <div 
          onClick={() => setIsShareModalOpen(false)}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        />
        
        {/* Content Container */}
        <div className="relative w-full max-w-sm bg-[#faf8f4] dark:bg-[#161411] border border-[#e8e3da] dark:border-[#2a2520] shadow-2xl rounded-sm p-5 animate-fade-in-up">
          <div className="flex items-center justify-between border-b border-[#e8e3da]/60 dark:border-[#2a2520]/60 pb-3 mb-4">
            <h3 className="text-sm font-sans font-semibold tracking-wider uppercase text-[#c9a96e]">Share Options</h3>
            <button 
              onClick={() => setIsShareModalOpen(false)}
              className="text-[#8a7f72] hover:text-[#c9a96e] p-1 transition-colors cursor-pointer"
              aria-label="Close share options"
            >
              <X size={15} />
            </button>
          </div>

          <div className="space-y-3">
            {/* Share Devotional Option */}
            <button
              onClick={shareDevotional}
              className="w-full flex items-start gap-3.5 p-3 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] text-left hover:border-[#c9a96e]/40 hover:bg-[#c9a96e]/5 transition-all group cursor-pointer"
            >
              <div className="p-2 rounded-sm bg-[#c9a96e]/10 text-[#c9a96e] mt-0.5 animate-pulse-slow">
                <BookOpen size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-sans font-semibold text-[#3a3530] dark:text-[#f0e8d8] group-hover:text-[#c9a96e] transition-colors">
                  Share This Devotional
                </p>
                <p className="text-[10px] font-sans text-[#8a7f72] mt-0.5 leading-relaxed truncate">
                  Includes &ldquo;{currentDevotional.title}&rdquo; and reference.
                </p>
              </div>
            </button>

            {/* Share Website Option */}
            <button
              onClick={shareMainLink}
              className="w-full flex items-start gap-3.5 p-3 rounded-sm border border-[#e8e3da] dark:border-[#2a2520] bg-white dark:bg-[#1a1815] text-left hover:border-[#c9a96e]/40 hover:bg-[#c9a96e]/5 transition-all group cursor-pointer"
            >
              <div className="p-2 rounded-sm bg-[#c9a96e]/10 text-[#c9a96e] mt-0.5">
                <ExternalLink size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-sans font-semibold text-[#3a3530] dark:text-[#f0e8d8] group-hover:text-[#c9a96e] transition-colors">
                  Share App Main Link
                </p>
                <p className="text-[10px] font-sans text-[#8a7f72] mt-0.5 leading-relaxed">
                  Shares the direct domain (devo.livingwordnra.com).
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Bible Lookup Modal */}
    <LookupModal isOpen={isLookupOpen} onClose={() => setIsLookupOpen(false)} />

    {/* PWA Home Screen Onboarding */}
    <A2HSOnboarding />

    {/* Appearance settings Bottom Sheet Modal — Mobile Only */}
    <SwipeableDrawer
      isOpen={isSettingsOpen}
      onClose={() => setIsSettingsOpen(false)}
      hasPeekState={false}
      showCloseButton={false}
      className="px-6 pb-8"
      wrapperClassName="lg:hidden"
    >
      <div className="space-y-5 pt-4">
        <div className="flex items-center justify-between border-b border-[#e8e3da]/40 dark:border-[#2a2520]/40 pb-2">
          <h3 className="text-sm font-sans font-bold uppercase tracking-wider text-[#c9a96e] flex items-center gap-1.5">
            <span className="font-serif text-base font-bold leading-none">Aa</span>
            Reading Appearance
          </h3>
          <button 
            onClick={() => setIsSettingsOpen(false)}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer p-0.5"
          >
            <X size={16} />
          </button>
        </div>

        {/* Typography Switcher */}
        <div className="space-y-2">
          <span className="text-xs uppercase tracking-wider text-gray-400 font-sans block">Typography Font:</span>
          <div className="flex gap-3">
            <button
              onClick={() => {
                setFontTheme('serif');
                localStorage.setItem('lwnra_font_theme', 'serif');
              }}
              className={`flex-1 py-2.5 text-sm font-serif rounded-sm border transition-all cursor-pointer ${
                fontTheme === 'serif'
                  ? 'bg-[#c9a96e]/10 border-[#c9a96e]/30 text-[#c9a96e] font-semibold'
                  : 'border-[#e8e3da] dark:border-[#3a3530] bg-white dark:bg-[#1a1815] text-[#8a7f72] dark:text-[#a49888]'
              }`}
            >
              Serif (Book)
            </button>
            <button
              onClick={() => {
                setFontTheme('sans');
                localStorage.setItem('lwnra_font_theme', 'sans');
              }}
              className={`flex-1 py-2.5 text-sm font-sans rounded-sm border transition-all cursor-pointer ${
                fontTheme === 'sans'
                  ? 'bg-[#c9a96e]/10 border-[#c9a96e]/30 text-[#c9a96e] font-semibold'
                  : 'border-[#e8e3da] dark:border-[#3a3530] bg-white dark:bg-[#1a1815] text-[#8a7f72] dark:text-[#a49888]'
              }`}
            >
              Sans-Serif (Clean)
            </button>
          </div>
        </div>

        {/* Font Size Adjuster */}
        <div className="space-y-2">
          <span className="text-xs uppercase tracking-wider text-gray-400 font-sans block">Text Size:</span>
          <div className="flex items-center justify-between bg-white dark:bg-[#1a1815] border border-[#e8e3da] dark:border-[#3a3530] rounded-sm h-11 overflow-hidden">
            <button
              onClick={decreaseFontSize}
              className="h-full px-5 text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] hover:bg-[#c9a96e]/5 transition-colors cursor-pointer text-sm font-semibold"
              title="Decrease text size"
            >
              A-
            </button>
            <div className="h-5 w-[1px] bg-[#e8e3da] dark:bg-[#3a3530]" />
            <span className="text-xs uppercase tracking-wider text-gray-400 font-sans px-4 select-none">
              {fontSize}px
            </span>
            <div className="h-5 w-[1px] bg-[#e8e3da] dark:bg-[#3a3530]" />
            <button
              onClick={increaseFontSize}
              className="h-full px-5 text-[#8a7f72] dark:text-[#a49888] hover:text-[#c9a96e] hover:bg-[#c9a96e]/5 transition-colors cursor-pointer text-sm font-semibold"
              title="Increase text size"
            >
              A+
            </button>
          </div>
        </div>

        {/* Text Color Options */}
        <div className="space-y-2 pb-2">
          <span className="text-xs uppercase tracking-wider text-gray-400 font-sans block">Text Color:</span>
          <div className="flex items-center justify-between p-2 rounded-sm border border-[#e8e3da] dark:border-[#3a3530] bg-white dark:bg-[#1a1815] gap-2">
            <button
              onClick={() => handleTextColorChange('default')}
              className={`h-7 w-7 rounded-full border transition-all cursor-pointer ${
                textColorOption === 'default' ? 'ring-2 ring-[#c9a96e] border-transparent scale-110' : 'border-[#e8e3da] dark:border-[#3a3530]'
              }`}
              style={{ backgroundColor: isDark ? '#a49888' : '#8a7f72' }}
              title="Default Color"
            />
            <button
              onClick={() => handleTextColorChange('ebony')}
              className={`h-7 w-7 rounded-full border transition-all cursor-pointer ${
                textColorOption === 'ebony' ? 'ring-2 ring-[#c9a96e] border-transparent scale-110' : 'border-[#e8e3da] dark:border-[#3a3530]'
              }`}
              style={{ backgroundColor: isDark ? '#f8f5ee' : '#1a1612' }}
              title="Ebony / Black"
            />
            <button
              onClick={() => handleTextColorChange('brown')}
              className={`h-7 w-7 rounded-full border transition-all cursor-pointer ${
                textColorOption === 'brown' ? 'ring-2 ring-[#c9a96e] border-transparent scale-110' : 'border-[#e8e3da] dark:border-[#3a3530]'
              }`}
              style={{ backgroundColor: isDark ? '#dfc8b3' : '#614124' }}
              title="Espresso Brown"
            />
            <button
              onClick={() => handleTextColorChange('green')}
              className={`h-7 w-7 rounded-full border transition-all cursor-pointer ${
                textColorOption === 'green' ? 'ring-2 ring-[#c9a96e] border-transparent scale-110' : 'border-[#e8e3da] dark:border-[#3a3530]'
              }`}
              style={{ backgroundColor: isDark ? '#b8c6be' : '#224732' }}
              title="Forest Sage"
            />
          </div>
        </div>
      </div>
    </SwipeableDrawer>
    <MiniPlayer />
    <FullPlayer isDark={isDark} fontTheme={fontTheme} onVisibilityChange={setIsAudioPlayerOpen} />
    </AudioPlayerProvider>
  );
}
