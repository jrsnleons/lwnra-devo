'use client';

import { useState, useEffect } from 'react';
import {
  BookOpen,
  BookText,
  HelpCircle,
  Sparkles,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  AlertTriangle
} from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import { useTheme } from "@/components/ThemeProvider"; // 🌍 Import your theme hook here to access tokens

interface DevotionalItem {
  id: string;
  createdTime: string | Date;
  permalinkUrl: string;
  scripture: string;
  title: string;
  content: string;
  verses: string[];
  reflectionQuestions: string[];
  prayer: string;
}

// ─── Shared token ─────────────────────────────────────────────────────────────
const GOLD = '#c9a96e';

// ─── Tiny ornamental cross SVG ────────────────────────────────────────────────
function Cross({ size = 10, color = GOLD, opacity = 0.5 }: { size?: number; color?: string; opacity?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" fill="none" style={{ opacity }}>
      <path d="M5 0v10M0 5h10" stroke={color} strokeWidth="1.2" />
    </svg>
  );
}

// ─── Section label ─────────────────────────────────────────────────────────────
function SectionLabel({ icon, label, dark }: { icon: React.ReactNode; label: string; dark: boolean }) {
  return (
    <div className="flex items-center gap-2.5 mb-4">
      <span style={{ color: GOLD }} className="opacity-80">{icon}</span>
      <span
        className="text-[9px] tracking-[0.28em] uppercase"
        style={{ fontFamily: 'sans-serif', color: dark ? '#8a9ab0' : '#9ca3af' }}
      >
        {label}
      </span>
      <div className="flex-1 h-px" style={{ background: dark ? '#2a2e3a' : '#e5e7eb' }} />
    </div>
  );
}

export default function DashboardPage() {
  const [devotionals, setDevotionals] = useState<DevotionalItem[]>([]);
  const [tokenStatus, setTokenStatus] = useState<string>('ACTIVE');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  
  // 🔄 Grab global theme sync values to seamlessly map dynamic color structures
  const { theme } = useTheme();
  const dark = theme === 'dark';

  useEffect(() => {
    async function fetchDevotionals() {
      try {
        const response = await fetch('/api/devotionals-raw');
        if (response.ok) {
          const data = await response.json();
          setDevotionals(data.devotionals || []);
          setTokenStatus(data.tokenStatus || 'ACTIVE');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchDevotionals();
  }, []);

  // ── Loading ──────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center gap-4 ${dark ? 'bg-[#0c0b09]' : 'bg-[#faf8f4]'}`}>
        <Cross size={20} color={GOLD} opacity={0.6} />
        <p className="text-[10px] tracking-[0.3em] uppercase" style={{ fontFamily: 'sans-serif', color: '#5a5550' }}>
          Loading today's word…
        </p>
      </div>
    );
  }

  // ── Empty ────────────────────────────────────────────────────────────────────
  if (devotionals.length === 0) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${dark ? 'bg-[#0c0b09]' : 'bg-[#faf8f4]'}`}>
        <div className="text-center space-y-3">
          <Cross size={16} color={GOLD} opacity={0.4} />
          <p className="text-sm" style={{ fontFamily: 'Georgia, serif', color: '#5a5550' }}>
            No devotionals stored yet.
          </p>
        </div>
      </div>
    );
  }

  const dev = devotionals[currentIndex];
  const formattedDate = new Date(dev.createdTime).toLocaleDateString('en-PH', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  // ── Theme tokens ─────────────────────────────────────────────────────────────
  const bg        = dark ? '#0c0b09'  : '#faf8f4';
  const surface   = dark ? '#111009'  : '#ffffff';
  const border    = dark ? '#1e1c18'  : '#e8e3da';
  const textPri   = dark ? '#e8e0d0'  : '#1a1612';
  const textSec   = dark ? '#6b6560'  : '#8a7f72';
  const textMuted = dark ? '#3a3530'  : '#c4b8a8';
  const verseBg   = dark ? '#0f0e0b'  : '#f5f0e8';
  const prayerBg  = dark ? '#0f0e0b'  : '#fdf8ef';

  return (
    <main
      className="min-h-screen transition-colors duration-300"
      style={{ background: bg, color: textPri, fontFamily: 'Georgia, serif' }}
    >
      {/* Top gold hairline */}
      <div className="h-px w-full" style={{ background: `linear-gradient(to right, transparent, ${GOLD}55, transparent)` }} />

      {/* Grain overlay */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          opacity: 0.025,
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          backgroundSize: '128px',
        }}
      />

      <div className="max-w-xl mx-auto px-4 sm:px-5 py-8 sm:py-10 space-y-6 sm:space-y-8 relative">

        {/* ── Header ─────────────────────────────────────────────────────────── */}
        <header className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-[9px] tracking-[0.3em] uppercase" style={{ fontFamily: 'sans-serif', color: GOLD }}>
              Daily Word
            </p>
            <h1 className="text-2xl font-normal leading-tight" style={{ color: textPri }}>
              LWNRA<br />
              <span className="italic" style={{ color: GOLD }}>Devotionals</span>
            </h1>
          </div>

          {/* 🔄 Beautifully loaded global theme toggle configuration wrapper */}
          <div className="mt-1">
            <ThemeToggle />
          </div>
        </header>

        {/* ── Token warning ──────────────────────────────────────────────────── */}
        {tokenStatus === 'EXPIRED' && (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-sm"
            style={{ background: 'rgba(180,60,60,0.08)', border: '1px solid rgba(180,60,60,0.25)', color: '#c46b6b' }}
          >
            <AlertTriangle size={13} />
            <p className="text-[10px] tracking-[0.18em] uppercase" style={{ fontFamily: 'sans-serif' }}>
              Facebook token expired — sync offline
            </p>
          </div>
        )}

        {/* ── Navigation bar ─────────────────────────────────────────────────── */}
        <nav
          className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-3 rounded-sm"
          style={{ border: `1px solid ${border}`, background: surface }}
        >
          <button
            onClick={() => setCurrentIndex(p => Math.min(p + 1, devotionals.length - 1))}
            disabled={currentIndex === devotionals.length - 1}
            className="p-3 transition-opacity"
            style={{
              opacity: currentIndex === devotionals.length - 1 ? 0.2 : 1,
              color: textSec,
              cursor: currentIndex === devotionals.length - 1 ? 'not-allowed' : 'pointer',
            }}
          >
            <ChevronLeft size={16} />
          </button>

          <div className="text-center space-y-0.5">
            <p className="text-[9px] tracking-[0.25em] uppercase" style={{ fontFamily: 'sans-serif', color: GOLD }}>
              {currentIndex + 1} / {devotionals.length}
            </p>
            <p className="text-xs" style={{ fontFamily: 'sans-serif', color: textSec, fontWeight: 400 }}>
              {formattedDate}
            </p>
          </div>

          <button
            onClick={() => setCurrentIndex(p => Math.max(p - 1, 0))}
            disabled={currentIndex === 0}
            className="p-3 transition-opacity"
            style={{
              opacity: currentIndex === 0 ? 0.2 : 1,
              color: textSec,
              cursor: currentIndex === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            <ChevronRight size={16} />
          </button>
        </nav>

        {/* ── Main article card ──────────────────────────────────────────────── */}
        <article
          className="rounded-sm overflow-hidden"
          style={{ border: `1px solid ${border}`, background: surface }}
        >
          {/* Gold top hairline on card */}
          <div className="h-px" style={{ background: `linear-gradient(to right, transparent, ${GOLD}40, transparent)` }} />

          <div className="px-6 py-8 space-y-8">

            {/* Exposition title (main) + permalink */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[9px] tracking-[0.25em] uppercase" style={{ fontFamily: 'sans-serif', color: textMuted }}>
                  Today's Devotional
                </p>
                <h2 className="text-2xl font-normal leading-snug italic" style={{ color: textPri }}>
                  {dev.title || 'Untitled Reflection'}
                </h2>
              </div>
              <a
                href={dev.permalinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-shrink-0 mt-1 p-2 rounded-sm transition-colors"
                style={{ border: `1px solid ${border}`, color: textMuted }}
                title="View original post"
              >
                <ExternalLink size={13} />
              </a>
            </div>

            {/* Ornament divider */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px" style={{ background: border }} />
              <Cross size={8} color={GOLD} opacity={0.4} />
              <div className="flex-1 h-px" style={{ background: border }} />
            </div>

            {/* Verses */}
            {dev.verses.length > 0 && (
              <section>
                <SectionLabel icon={<BookOpen size={13} />} label="Scripture Readings" dark={dark} />
                <p
                  className="text-base font-normal mb-4 -mt-1"
                  style={{ color: GOLD, fontFamily: 'Georgia, serif' }}
                >
                  {dev.scripture}
                </p>
                <div className="space-y-3">
                  {dev.verses.map((v, idx) => (
                    <p
                      key={idx}
                      className="text-sm leading-relaxed pl-4 italic"
                      style={{
                        borderLeft: `2px solid ${GOLD}40`,
                        color: textSec,
                        fontFamily: 'Georgia, serif',
                        background: verseBg,
                        padding: '10px 14px',
                        borderRadius: '1px',
                      }}
                    >
                      {v}
                    </p>
                  ))}
                </div>
              </section>
            )}

            {/* Reflection questions */}
            {dev.reflectionQuestions.length > 0 && (
              <section>
                <SectionLabel icon={<HelpCircle size={13} />} label="Reflect & Apply" dark={dark} />
                <ol className="space-y-3 list-none">
                  {dev.reflectionQuestions.map((q, idx) => (
                    <li
                      key={idx}
                      className="text-sm leading-relaxed flex gap-3"
                      style={{ color: textSec, fontFamily: 'Georgia, serif' }}
                    >
                      <span
                        className="text-[10px] mt-0.5 flex-shrink-0 w-4 text-right"
                        style={{ fontFamily: 'sans-serif', color: GOLD, opacity: 0.7 }}
                      >
                        {idx + 1}.
                      </span>
                      {q}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Exposition / content */}
            <section>
              <SectionLabel icon={<BookText size={13} />} label="Daily Exposition" dark={dark} />
              <div
                className="text-sm leading-[1.9] space-y-4 whitespace-pre-line"
                style={{ color: textSec, fontFamily: 'Georgia, serif' }}
              >
                {dev.content}
              </div>
            </section>

            {/* Prayer */}
            <section>
              <SectionLabel icon={<Sparkles size={13} />} label="Prayer" dark={dark} />
              <blockquote
                className="px-5 py-4 rounded-sm italic text-sm leading-relaxed relative"
                style={{
                  background: prayerBg,
                  borderTop: `1px solid ${border}`,
                  borderRight: `1px solid ${border}`,
                  borderBottom: `1px solid ${border}`,
                  borderLeft: `2px solid ${GOLD}70`,
                  color: textSec,
                  fontFamily: 'Georgia, serif',
                }}
              >
                "{dev.prayer}"
              </blockquote>
            </section>

          </div>

          {/* Card bottom rule */}
          <div className="h-px" style={{ background: border }} />
          <div
            className="px-6 py-3 flex items-center justify-between"
            style={{ background: dark ? '#0f0e0b' : '#f5f0e8' }}
          >
            <p className="text-[9px] tracking-[0.2em] uppercase" style={{ fontFamily: 'sans-serif', color: textMuted }}>
              LWNRA · Daily Word
            </p>
            <Cross size={8} color={GOLD} opacity={0.3} />
          </div>
        </article>

      </div>

      {/* Bottom gold hairline */}
      <div className="h-px w-full" style={{ background: `linear-gradient(to right, transparent, ${GOLD}30, transparent)` }} />
    </main>
  );
}
