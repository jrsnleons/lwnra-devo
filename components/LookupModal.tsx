"use client";

import React, { useState, useEffect, useRef } from 'react';
import { X, Search, Loader2, BookOpen } from 'lucide-react';
import SwipeableDrawer from './SwipeableDrawer';

interface LookupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface LookupResult {
  reference: string;
  text: string;
  verses?: { verse: number; text: string }[];
}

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

export default function LookupModal({ isOpen, onClose }: LookupModalProps) {
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupVersion, setLookupVersion] = useState('ESV');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);

  // Animated visibility: renders the panel while animating out
  const [isMounted, setIsMounted] = useState(false);
  const [isAnimatingIn, setIsAnimatingIn] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Cancel any pending unmount
      if (closeTimer.current) clearTimeout(closeTimer.current);
      setIsMounted(true);
      // Trigger enter animation on next frame
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsAnimatingIn(true));
      });
    } else {
      // Trigger exit animation then unmount after transition
      setIsAnimatingIn(false);
      closeTimer.current = setTimeout(() => setIsMounted(false), 340);
    }
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, [isOpen]);

  // Load preferred Bible version on mount
  useEffect(() => {
    const savedVersion = localStorage.getItem('lwnra_lookup_version');
    if (savedVersion) {
      const upper = savedVersion.toUpperCase();
      if (['ESV', 'NIV', 'NLT'].includes(upper)) setLookupVersion(upper);
    }
  }, []);

  // Prevent background scrolling on mobile when open
  useEffect(() => {
    const checkScrollLock = () => {
      if (isOpen && window.innerWidth < 1024) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    };
    checkScrollLock();
    window.addEventListener('resize', checkScrollLock);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('resize', checkScrollLock);
    };
  }, [isOpen]);

  const handleLookupSearch = async (versionToUse = lookupVersion) => {
    if (!lookupQuery.trim()) return;
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await fetch(`/api/bible?reference=${encodeURIComponent(lookupQuery.trim())}&translation=${versionToUse}`);
      if (!res.ok) throw new Error("Check spelling (e.g. John 3:16) and try again.");
      const data = await res.json();
      if (!data.text || data.text.trim() === '' || (data.verses && data.verses.length === 0)) {
        throw new Error("Check spelling (e.g. John 3:16) and try again.");
      }
      setLookupResult({ reference: data.reference, text: data.text, verses: data.verses });
      localStorage.setItem('lwnra_lookup_version', versionToUse);
    } catch (err: any) {
      setLookupError(err.message || "Failed to load scripture. Please try again.");
      setLookupResult(null);
    } finally {
      setLookupLoading(false);
    }
  };

  // Re-run lookup when version changes if a result is already shown
  useEffect(() => {
    if (isOpen && lookupResult && lookupQuery.trim()) {
      handleLookupSearch(lookupVersion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookupVersion]);

  if (!isMounted) return null;

  return (
    <>
      {/* ── Mobile: touch-draggable bottom drawer (screens < 640px) ── */}
      <SwipeableDrawer
        isOpen={isOpen}
        onClose={onClose}
        hasPeekState={true}
        showCloseButton={false}
        wrapperClassName="sm:hidden"
      >
        <LookupContent
          lookupQuery={lookupQuery}
          setLookupQuery={setLookupQuery}
          lookupVersion={lookupVersion}
          setLookupVersion={setLookupVersion}
          lookupLoading={lookupLoading}
          lookupError={lookupError}
          lookupResult={lookupResult}
          handleLookupSearch={handleLookupSearch}
          onClose={onClose}
        />
      </SwipeableDrawer>

      {/* ── Tablet: centered modal card (640px <= screen < 1024px) ── */}
      <div
        className={`hidden sm:flex lg:hidden fixed inset-0 z-50 items-center justify-center p-6 transition-all duration-300 ${
          isAnimatingIn ? 'bg-black/60 backdrop-blur-sm' : 'bg-black/0 backdrop-blur-none pointer-events-none'
        }`}
        onClick={onClose}
      >
        <div
          className={`relative w-full max-w-lg bg-[#faf8f4] dark:bg-[#161411] border border-[#e8e3da] dark:border-[#2a2520] shadow-2xl flex flex-col rounded-sm overflow-hidden max-h-[80vh] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
            isAnimatingIn
              ? 'translate-y-0 opacity-100 scale-100'
              : 'translate-y-8 opacity-0 scale-95'
          }`}
          onClick={e => e.stopPropagation()}
        >
          <LookupContent
            lookupQuery={lookupQuery}
            setLookupQuery={setLookupQuery}
            lookupVersion={lookupVersion}
            setLookupVersion={setLookupVersion}
            lookupLoading={lookupLoading}
            lookupError={lookupError}
            lookupResult={lookupResult}
            handleLookupSearch={handleLookupSearch}
            onClose={onClose}
          />
        </div>
      </div>

      {/* ── Desktop: right-side slide panel (>= 1024px) ── */}
      <div
        className={`hidden lg:flex lg:flex-col fixed top-0 right-0 bottom-0 z-40 w-80 xl:w-96 bg-[#faf8f4] dark:bg-[#161411] border-l border-[#e8e3da] dark:border-[#2a2520] shadow-2xl transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isAnimatingIn
            ? 'translate-x-0 opacity-100'
            : 'translate-x-6 opacity-0 pointer-events-none'
        }`}
      >
        <LookupContent
          lookupQuery={lookupQuery}
          setLookupQuery={setLookupQuery}
          lookupVersion={lookupVersion}
          setLookupVersion={setLookupVersion}
          lookupLoading={lookupLoading}
          lookupError={lookupError}
          lookupResult={lookupResult}
          handleLookupSearch={handleLookupSearch}
          onClose={onClose}
        />
      </div>
    </>
  );
}

// ─── Inner content — shared between mobile + desktop ───────────────────────

interface LookupContentProps {
  lookupQuery: string;
  setLookupQuery: (q: string) => void;
  lookupVersion: string;
  setLookupVersion: (v: string) => void;
  lookupLoading: boolean;
  lookupError: string | null;
  lookupResult: LookupResult | null;
  handleLookupSearch: (version?: string) => void;
  onClose: () => void;
}

function LookupContent({
  lookupQuery,
  setLookupQuery,
  lookupVersion,
  setLookupVersion,
  lookupLoading,
  lookupError,
  lookupResult,
  handleLookupSearch,
  onClose,
}: LookupContentProps) {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#e8e3da] dark:border-[#3a3530] bg-[#f5f0e8] dark:bg-[#1a1815] shrink-0">
        <div className="flex items-center gap-2">
          <BookOpen size={13} className="text-[#c9a96e]" />
          <span className="text-[10px] tracking-[0.25em] uppercase text-[#c9a96e] font-sans font-semibold">
            Bible Lookup
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 hover:bg-[#c9a96e]/10 text-[#8a7f72] hover:text-[#c9a96e] rounded-sm transition-colors cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      {/* Search Controls */}
      <div className="px-5 py-3 border-b border-[#e8e3da] dark:border-[#2a2520] flex flex-col gap-2 bg-[#fdfbf7] dark:bg-[#1a1815] shrink-0">
        <div className="flex items-center gap-2 bg-[#faf8f4]/60 dark:bg-[#110f0d]/60 border border-[#e8e3da] dark:border-[#2a2520] rounded-sm px-2.5 py-1.5">
          <Search size={12} className="text-[#c9a96e]/70 flex-shrink-0" />
          <input
            type="text"
            value={lookupQuery}
            onChange={e => setLookupQuery(e.target.value)}
            placeholder="Enter reference (e.g. John 3:16)..."
            onKeyDown={e => { if (e.key === 'Enter') handleLookupSearch(); }}
            autoFocus
            className="w-full bg-transparent border-none outline-none text-xs font-sans text-[#8a7f72] dark:text-[#a49888] placeholder-[#c4b8a8]/80 focus:ring-0 p-0"
          />
          {lookupQuery && (
            <button
              onClick={() => setLookupQuery('')}
              className="text-[#c4b8a8] hover:text-[#8a7f72] transition-colors flex-shrink-0"
            >
              <X size={11} />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <select
            value={lookupVersion}
            onChange={e => setLookupVersion(e.target.value)}
            className="flex-1 bg-[#f5f0e8] dark:bg-[#110f0d] text-[#8a7f72] dark:text-[#a49888] border border-[#e8e3da] dark:border-[#2a2520] rounded-sm py-1.5 px-2 text-xs font-sans tracking-wide focus:outline-none cursor-pointer"
          >
            <option value="ESV">ESV (English Standard)</option>
            <option value="NLT">NLT (New Living)</option>
            <option value="NIV">NIV (New International)</option>
          </select>

          <button
            onClick={() => handleLookupSearch()}
            disabled={lookupLoading || !lookupQuery.trim()}
            className="flex items-center gap-1.5 bg-[#c9a96e] hover:bg-[#b09158] disabled:opacity-50 disabled:cursor-not-allowed text-[#faf8f4] rounded-sm px-4 py-1.5 text-xs font-sans font-medium transition-all cursor-pointer active:scale-95"
          >
            {lookupLoading ? <Loader2 size={11} className="animate-spin" /> : <Search size={11} />}
            Search
          </button>
        </div>
      </div>

      {/* Results Area */}
      <div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-white dark:bg-[#1a1815]">
        {lookupLoading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <span className="w-6 h-6 border-2 border-[#c9a96e] border-t-transparent rounded-full animate-spin" />
            <p className="text-[10px] font-sans text-[#c4b8a8] tracking-wider uppercase">Loading…</p>
          </div>
        ) : lookupError ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs text-[#b25b49] dark:text-[#d38b7c] font-sans">{lookupError}</p>
            <p className="text-[10px] font-sans text-[#c4b8a8]">Try: John 3:16 · Psalm 23 · Romans 8:28</p>
          </div>
        ) : lookupResult ? (
          <div className="animate-fade-in-up">
            <p className="text-[10px] tracking-[0.2em] uppercase font-sans text-[#c9a96e] font-semibold mb-4 border-b border-[#e8e3da]/40 pb-2 select-none">
              {lookupResult.reference} <span className="opacity-60">· {lookupVersion.toUpperCase()}</span>
            </p>
            {lookupResult.verses ? (
              <p className="text-[15px] font-serif leading-relaxed text-[#5a5550] dark:text-[#d4cdbf]">
                {lookupResult.verses.map((v, i) => (
                  <span key={`${v.verse}-${i}`} className="mr-1.5 inline">
                    <sup className="text-[#c9a96e] font-semibold mr-0.5 select-none" style={{ fontSize: '0.75em' }}>
                      {v.verse}
                    </sup>
                    {renderTextWithNotes(v.text.trim())}{' '}
                  </span>
                ))}
              </p>
            ) : (
              <p className="text-[15px] font-serif leading-relaxed text-[#5a5550] dark:text-[#d4cdbf] whitespace-pre-line">
                {renderTextWithNotes(lookupResult.text.trim())}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-12">
            <BookOpen size={28} className="text-[#e8e3da] dark:text-[#3a3530]" strokeWidth={1} />
            <p className="text-xs text-[#a49888] font-sans select-none">
              Type a reference above<br />to look up a passage.
            </p>
            <p className="text-[10px] font-sans text-[#c4b8a8]">e.g. John 3:16 · Psalm 23:1-6</p>
          </div>
        )}
      </div>
    </div>
  );
}
