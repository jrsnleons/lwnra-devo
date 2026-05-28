'use client';

import React, { useEffect, useState } from 'react';
import DevotionalClientWrapper from '@/components/DevotionalClientWrapper';
import { BookOpen, BookText, HelpCircle, Sparkles, WifiOff } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import { Cross, SectionLabel } from '../DashboardComponents';

const GOLD = '#c9a96e';

export default function OfflinePage() {
  const [favorites, setFavorites] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('lwnra_favorites');
    if (saved) {
      try {
        setFavorites(JSON.parse(saved));
      } catch (e) {
        console.error("Error parsing favorites", e);
      }
    }
    setIsLoaded(true);
  }, []);

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#faf8f4] dark:bg-[#0c0b09] flex items-center justify-center">
        <div className="text-center font-serif text-[#8a7f72] animate-pulse">Loading offline reader...</div>
      </div>
    );
  }

  if (favorites.length > 0) {
    const compactList = favorites.map(f => ({
      id: f.id,
      title: f.title,
      createdTime: f.createdTime
    }));

    return (
      <DevotionalClientWrapper
        initialDevotional={favorites[0]}
        allDevotionalsList={compactList}
        olderUrl={null}
        newerUrl={null}
        tokenStatus="ACTIVE"
      />
    );
  }

  return (
    <main className="min-h-screen transition-colors duration-300 bg-[#faf8f4] dark:bg-[#0c0b09] text-[#1a1612] dark:text-[#e8e0d0] font-serif">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
      
      <div 
        className="fixed inset-0 pointer-events-none opacity-[0.025]" 
        style={{
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          backgroundSize: '128px',
        }}
      />

      <div className="max-w-xl mx-auto px-4 sm:px-5 py-8 sm:py-10 space-y-6 sm:space-y-8 relative">
        <header className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-[9px] tracking-[0.3em] uppercase text-[#c9a96e] font-sans">Daily Word</p>
            <h1 className="text-2xl font-normal leading-tight">
              LWNRA<br /><span className="italic text-[#c9a96e]">Devotionals</span>
            </h1>
          </div>
          <div className="mt-1"><ThemeToggle /></div>
        </header>

        <div className="flex items-center gap-3 px-4 py-3 rounded-sm bg-[#c9a96e]/10 border border-[#c9a96e]/20 text-[#c9a96e]">
          <WifiOff size={13} />
          <p className="text-[10px] tracking-[0.18em] uppercase font-sans">You are currently offline</p>
        </div>

        <article className="rounded-sm overflow-hidden border border-[#e8e3da] dark:border-[#1e1c18] bg-white dark:bg-[#111009] shadow-md opacity-60">
          <div className="h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <div className="px-6 py-8 space-y-8">
            <div className="space-y-1">
              <p className="text-[9px] tracking-[0.25em] uppercase text-[#c4b8a8] dark:text-[#3a3530] font-sans">Connection Required</p>
              <h2 className="text-2xl font-normal leading-snug italic">Waiting for connection...</h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-[#e8e3da] dark:bg-[#1e1c18]" />
              <Cross size={8} color={GOLD} opacity={0.4} />
              <div className="flex-1 h-px bg-[#e8e3da] dark:bg-[#1e1c18]" />
            </div>

            <section>
              <SectionLabel icon={<BookOpen size={13} />} label="Scripture" />
              <div className="h-4 w-3/4 bg-[#e8e3da] dark:bg-[#1e1c18] animate-pulse rounded-sm" />
            </section>

            <section>
              <SectionLabel icon={<HelpCircle size={13} />} label="Reflect" />
              <div className="space-y-2">
                <div className="h-3 w-full bg-[#e8e3da] dark:bg-[#1e1c18] animate-pulse rounded-sm" />
                <div className="h-3 w-5/6 bg-[#e8e3da] dark:bg-[#1e1c18] animate-pulse rounded-sm" />
              </div>
            </section>

            <section>
              <SectionLabel icon={<BookText size={13} />} label="Exposition" />
              <div className="space-y-3">
                <div className="h-3 w-full bg-[#e8e3da] dark:bg-[#1e1c18] animate-pulse rounded-sm" />
                <div className="h-3 w-full bg-[#e8e3da] dark:bg-[#1e1c18] animate-pulse rounded-sm" />
                <div className="h-3 w-2/3 bg-[#e8e3da] dark:bg-[#1e1c18] animate-pulse rounded-sm" />
              </div>
            </section>

            <section>
              <SectionLabel icon={<Sparkles size={13} />} label="Prayer" />
              <div className="h-10 w-full bg-[#e8e3da] dark:bg-[#1e1c18] animate-pulse rounded-sm" />
            </section>
          </div>

          <div className="h-px bg-[#e8e3da] dark:bg-[#1e1c18]" />
          <div className="px-6 py-3 flex items-center justify-between bg-[#f5f0e8] dark:bg-[#0f0e0b]">
            <p className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#c4b8a8] dark:text-[#3a3530]">LWNRA · Daily Word</p>
            <Cross size={8} color={GOLD} opacity={0.3} />
          </div>
        </article>
        
        <div className="text-center">
          <button 
            onClick={() => window.location.reload()}
            className="text-[10px] tracking-[0.2em] uppercase font-sans text-[#c9a96e] hover:underline"
          >
            Try Reconnecting
          </button>
        </div>
      </div>
    </main>
  );
}
