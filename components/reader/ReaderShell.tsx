"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Bell, BellOff, BookOpen, CalendarDays, Menu, Moon, Search, Smartphone, Sun, X } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { readerFontVars } from './fonts';
import { NoticeProvider, useNotice } from './Notice';
import { VerseLookupProvider, useVerseLookup } from './VerseDialog';
import { useReminder } from './useReminder';
import { KEYS, readString, write } from './storage';
import Popover from './Popover';
import BrandMark from '@/components/BrandMark';

const A2HSOnboarding = dynamic(() => import('@/components/A2HSOnboarding'), { ssr: false });
const InAppBrowserNote = dynamic(() => import('@/components/InAppBrowserNote'), { ssr: false });
const Welcome = dynamic(() => import('./Welcome'), { ssr: false });

export function CrossMark({ size = 24 }: { size?: number }) {
  return <BrandMark size={size} />;
}

export const iconButton =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2.5 text-[14px] font-medium text-r-ink transition-colors hover:bg-r-wash disabled:cursor-default disabled:text-r-line-2 disabled:hover:bg-transparent';

function useStandalone() {
  const [standalone, setStandalone] = useState(true);
  useEffect(() => {
    setStandalone(window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
  }, []);
  return standalone;
}

const installApp = () => window.dispatchEvent(new CustomEvent('lwnra-trigger-install'));

function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme} className={iconButton} aria-label={theme === 'dark' ? 'Switch to light page' : 'Switch to dark page'}>
      {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

function ReminderButton({ withLabel = false }: { withLabel?: boolean }) {
  const { state, toggle } = useReminder();
  const notify = useNotice();
  if (state === 'unsupported') return null;
  const on = state === 'on';
  const label = on ? 'Morning reminder is on' : 'Get a morning reminder';
  return (
    <button
      type="button"
      onClick={async () => {
        const msg = await toggle();
        if (msg) notify(msg);
      }}
      disabled={state === 'busy'}
      aria-pressed={on}
      aria-label={withLabel ? undefined : label}
      className={withLabel ? menuItem : iconButton}
    >
      {on ? <Bell size={18} aria-hidden="true" fill="currentColor" /> : <BellOff size={18} aria-hidden="true" />}
      {withLabel && <span className="flex-1 text-left">{on ? 'Morning reminder: on' : 'Morning reminder: off'}</span>}
    </button>
  );
}

const menuItem = 'flex h-12 w-full items-center gap-3 rounded-lg px-3 text-[16px] text-r-ink hover:bg-r-wash';

function PhoneMenu() {
  const [open, setOpen] = useState(false);
  const lookup = useVerseLookup();
  const { theme, toggleTheme } = useTheme();
  const standalone = useStandalone();
  return (
    <div className="relative md:hidden">
      <button type="button" className={iconButton} aria-label="Menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} label="Menu">
        <nav aria-label="Site" className="flex flex-col gap-1">
          <Link href="/" className={menuItem} onClick={() => setOpen(false)}>
            <BookOpen size={18} aria-hidden="true" /> Today’s devotional
          </Link>
          <Link href="/archive" className={menuItem} onClick={() => setOpen(false)}>
            <CalendarDays size={18} aria-hidden="true" /> All devotionals
          </Link>
          <button type="button" className={menuItem} onClick={() => { setOpen(false); lookup(); }}>
            <Search size={18} aria-hidden="true" /> Look up a passage
          </button>
          <div className="my-1 h-px bg-r-line" />
          <button type="button" className={menuItem} onClick={toggleTheme} aria-pressed={theme === 'dark'}>
            <Moon size={18} aria-hidden="true" /> <span className="flex-1 text-left">Dark page</span>
            <span className="text-[14px] text-r-ink-2">{theme === 'dark' ? 'On' : 'Off'}</span>
          </button>
          <ReminderButton withLabel />
          {!standalone && (
            <button type="button" className={menuItem} onClick={() => { setOpen(false); installApp(); }}>
              <Smartphone size={18} aria-hidden="true" /> Add to home screen
            </button>
          )}
        </nav>
      </Popover>
    </div>
  );
}

function Announcement({ text }: { text: string }) {
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    setHidden(readString(KEYS.announcement) === text);
  }, [text]);
  if (hidden) return null;
  return (
    <div className="flex items-start justify-center gap-2 border-b border-r-line px-4 py-2 text-[14px] text-r-ink-2 md:items-center">
      <p className="max-w-[72ch] py-1.5 text-center">{text}</p>
      <button
        type="button"
        onClick={() => {
          write(KEYS.announcement, text);
          setHidden(true);
        }}
        aria-label="Dismiss announcement"
        className="-my-1 -mr-2 flex h-9 w-9 flex-none items-center justify-center rounded-lg hover:bg-r-wash"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

function Footer() {
  const standalone = useStandalone();
  const lookup = useVerseLookup();
  const link = 'text-r-ink-2 underline-offset-4 hover:text-r-ink hover:underline';
  return (
    <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-r-line px-6 py-8 text-[14px] text-r-ink-2 md:px-8">
      <span>Living Word NRA · A devotional every morning</span>
      <nav aria-label="More" className="flex flex-wrap gap-x-6 gap-y-2">
        <Link href="/archive" className={link}>All devotionals</Link>
        <button type="button" className={link} onClick={() => lookup()}>Look up a passage</button>
        {!standalone && <button type="button" className={link} onClick={installApp}>Add to home screen</button>}
      </nav>
    </footer>
  );
}

/**
 * The frame around every reading page: header, announcement, footer, and the
 * shared notice line and passage dialog. Pages fill the header's middle
 * (`center` on wide screens, `phoneCenter` on phones) and its right side.
 */
export default function ReaderShell({
  center,
  phoneCenter,
  actions,
  announcement,
  bottomBar,
  children,
}: {
  center?: React.ReactNode;
  phoneCenter?: React.ReactNode;
  actions?: React.ReactNode;
  announcement?: string;
  bottomBar?: React.ReactNode;
  children: React.ReactNode;
}) {
  const provided = useContext(ProvidedContext);
  const page = (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-r-raised focus:px-3 focus:py-2">
        Skip to the devotional
      </a>
      <header className="r-header r-material sticky top-0 z-40 flex items-center gap-3 px-2 py-1.5 md:gap-6 md:px-8 md:py-3 lg:px-12">
        <span className="r-progress" aria-hidden="true" />
        <Link href="/" className="flex flex-1 items-center gap-2.5 rounded-lg px-2 py-2 text-r-ink no-underline md:flex-[1_1_200px] md:px-0" aria-label="Living Word NRA, today’s devotional">
          <CrossMark />
          <span className="hidden items-baseline gap-2.5 md:flex">
            <span className="font-r-serif text-[18px] font-medium tracking-[-0.005em]">Living Word NRA</span>
            <span className="hidden font-r-serif text-[15px] tracking-[0.08em] text-r-gold-ink [font-variant-caps:all-small-caps] xl:inline">Devotionals</span>
          </span>
        </Link>
        <div className="hidden md:block">{center}</div>
        <div className="md:hidden">{phoneCenter}</div>
        <div className="flex flex-1 items-center justify-end gap-0.5 md:flex-[1_1_200px]">
          <div className="hidden items-center gap-0.5 md:flex">
            {actions}
            <ThemeButton />
            <ReminderButton />
          </div>
          <PhoneMenu />
        </div>
      </header>
      {announcement && <Announcement text={announcement} />}
      <main id="main" className="flex-1">{children}</main>
      <Footer />
      {bottomBar}
      <A2HSOnboarding />
      <InAppBrowserNote />
      <Welcome />
    </>
  );
  return provided ? page : <ReaderProviders>{page}</ReaderProviders>;
}

const ProvidedContext = createContext(false);

/**
 * The reader's page frame plus its notices and passage dialog. ReaderShell adds
 * it on its own; a page whose own components (above the shell) need notices or
 * the dialog wraps itself in it instead.
 */
export function ReaderProviders({ children }: { children: React.ReactNode }) {
  return (
    <div className={`reader ${readerFontVars} flex min-h-dvh flex-col`}>
      <NoticeProvider>
        <VerseLookupProvider>
          <ProvidedContext.Provider value={true}>{children}</ProvidedContext.Provider>
        </VerseLookupProvider>
      </NoticeProvider>
    </div>
  );
}
