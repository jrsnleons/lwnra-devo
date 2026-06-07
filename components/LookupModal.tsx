"use client";

import React, { useState, useEffect } from 'react';
import { X, Search } from 'lucide-react';

interface LookupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface LookupResult {
  reference: string;
  text: string;
  verses?: { verse: number; text: string }[];
}

export default function LookupModal({ isOpen, onClose }: LookupModalProps) {
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupVersion, setLookupVersion] = useState('ESV');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);

  // Load preferred Bible version on mount
  useEffect(() => {
    const savedVersion = localStorage.getItem('lwnra_lookup_version');
    if (savedVersion) {
      const upper = savedVersion.toUpperCase();
      if (['ESV', 'NIV', 'NLT'].includes(upper)) {
        setLookupVersion(upper);
      }
    }
  }, []);

  // Prevent background scrolling ONLY on mobile when open
  useEffect(() => {
    const checkScrollLock = () => {
      // Only lock body scroll on mobile screens when open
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
      if (!res.ok) {
        throw new Error("It seems you didn't write it properly. Check spelling (e.g. John 3:16) and try again.");
      }
      const data = await res.json();
      if (!data.text || data.text.trim() === '' || (data.verses && data.verses.length === 0)) {
        throw new Error("It seems you didn't write it properly. Check spelling (e.g. John 3:16) and try again.");
      }
      setLookupResult({
        reference: data.reference,
        text: data.text,
        verses: data.verses
      });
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

  return (
    <>
      {/* ── Mobile Modal ── */}
      {isOpen && (
        <div 
          className="lg:hidden fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in" 
          onClick={onClose}
        >
          <div 
            className="relative w-full max-w-lg bg-[#faf8f4] dark:bg-[#161411] border border-[#e8e3da] dark:border-[#2a2520] shadow-2xl flex flex-col rounded-sm overflow-hidden max-h-[85vh] md:max-h-[80vh]"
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
      )}

      {/* ── Desktop Sidebar / Right Panel ── */}
      <div 
        className={`hidden lg:flex lg:flex-col fixed top-0 right-0 bottom-0 z-40 w-80 xl:w-96 bg-[#faf8f4] dark:bg-[#161411] border-l border-[#e8e3da] dark:border-[#2a2520] shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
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

// Extract internal content layout to a sub-component for reuse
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
  onClose
}: LookupContentProps) {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#e8e3da] dark:border-[#3a3530] bg-[#f5f0e8] dark:bg-[#1a1815] shrink-0">
        <span className="text-[10px] tracking-[0.25em] uppercase text-[#c9a96e] font-sans font-semibold">
          Bible Lookup
        </span>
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
            onChange={(e) => setLookupQuery(e.target.value)}
            placeholder="Enter reference (e.g. John 3:16)..."
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleLookupSearch();
            }}
            className="w-full bg-transparent border-none outline-none text-xs font-sans text-[#8a7f72] dark:text-[#a49888] placeholder-[#c4b8a8]/80 focus:ring-0 p-0"
          />
        </div>
        
        <div className="flex gap-2">
          <select
            value={lookupVersion}
            onChange={(e) => setLookupVersion(e.target.value)}
            className="flex-1 bg-[#f5f0e8] dark:bg-[#110f0d] text-[#8a7f72] dark:text-[#a49888] border border-[#e8e3da] dark:border-[#2a2520] rounded-sm py-1.5 px-2 text-xs font-sans tracking-wide focus:outline-none cursor-pointer"
          >
            <option value="ESV">ESV (English Standard)</option>
            <option value="NLT">NLT (New Living)</option>
            <option value="NIV">NIV (New International)</option>
          </select>
          
          <button
            onClick={() => handleLookupSearch()}
            className="bg-[#c9a96e] hover:bg-[#b09158] text-[#faf8f4] rounded-sm px-4 py-1.5 text-xs font-sans font-medium transition-colors cursor-pointer"
          >
            Search
          </button>
        </div>
      </div>

      {/* Results Area */}
      <div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-white dark:bg-[#1a1815]">
        {lookupLoading ? (
          <div className="flex justify-center py-8">
            <span className="w-6 h-6 border-2 border-[#c9a96e] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : lookupError ? (
          <p className="text-xs text-[#b25b49] dark:text-[#d38b7c] font-sans text-center py-4">{lookupError}</p>
        ) : lookupResult ? (
          <div className="animate-fade-in">
            <p className="text-[10px] tracking-[0.2em] uppercase font-sans text-[#c9a96e] font-semibold mb-3 border-b border-[#e8e3da]/40 pb-1.5 select-none">
              {lookupResult.reference} ({lookupVersion.toUpperCase()})
            </p>
            
            {lookupResult.verses ? (
              <p className="text-[15px] font-serif leading-relaxed text-[#5a5550] dark:text-[#d4cdbf]">
                {lookupResult.verses.map((v, i) => (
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
                {lookupResult.text.trim()}
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#a49888] font-sans text-center py-8 select-none">
            Type a scripture passage above to start reading.
          </p>
        )}
      </div>
    </div>
  );
}
