"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  AudioLines,
  BookOpen,
  CalendarDays,
  ChartColumn,
  Ellipsis,
  LogOut,
  Megaphone,
  Search,
  Server,
  X,
} from 'lucide-react';
import { ToastProvider } from './Toast';
import BrandMark from '@/components/BrandMark';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  /** Paths that count as this item, beyond its own href prefix. */
  exact?: boolean;
}

const NAV: NavItem[] = [
  { href: '/admin', label: 'Today', icon: <CalendarDays size={18} aria-hidden="true" />, exact: true },
  { href: '/admin/devotionals', label: 'Devotionals', icon: <BookOpen size={18} aria-hidden="true" /> },
  { href: '/admin/audience', label: 'Audience', icon: <Megaphone size={18} aria-hidden="true" /> },
  { href: '/admin/analytics', label: 'Analytics', icon: <ChartColumn size={18} aria-hidden="true" /> },
  { href: '/admin/audio', label: 'Audio', icon: <AudioLines size={18} aria-hidden="true" /> },
  { href: '/admin/system', label: 'System', icon: <Server size={18} aria-hidden="true" /> },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function CrossMark({ size = 24 }: { size?: number }) {
  return <BrandMark size={size} color="#c9a96e" />;
}

async function signOut() {
  try {
    await fetch('/api/admin/logout', { method: 'POST' });
  } finally {
    window.location.href = '/admin-login';
  }
}

export default function AdminShell({
  children,
  systemNeedsAttention,
  paused = false,
}: {
  children: React.ReactNode;
  systemNeedsAttention: boolean;
  paused?: boolean;
}) {
  const pathname = usePathname() || '/admin';
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);

  // Ctrl/Cmd + K jumps to the devotional search from anywhere in the admin.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        router.push('/admin/devotionals?search=1');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  useEffect(() => setMoreOpen(false), [pathname]);

  const dot = (item: NavItem) =>
    item.href === '/admin/system' && systemNeedsAttention ? (
      <>
        <span className="ml-auto h-2 w-2 rounded-full bg-attn-mark" aria-hidden="true" />
        <span className="sr-only">, needs attention</span>
      </>
    ) : null;

  return (
    <ToastProvider>
      <div className="admin flex min-h-dvh">
        {/* Desktop sidebar */}
        <nav
          aria-label="Admin"
          className="sticky top-0 hidden h-dvh w-[232px] self-start flex-none flex-col gap-5 bg-side px-3.5 py-5 text-side-ink lg:flex"
        >
          <Link href="/admin" className="flex items-center gap-2.5 rounded-md px-1.5 py-1 text-side-ink no-underline">
            <CrossMark />
            <span className="flex flex-col gap-px">
              <span className="font-reading text-[16px] font-medium tracking-[0.01em]">LWNRA</span>
              <span className="text-[13px] text-side-2">Devotionals admin</span>
            </span>
          </Link>

          <Link
            href="/admin/devotionals?search=1"
            className="flex h-9 items-center gap-2.5 rounded-md border border-[#3a332b] bg-[#2a251f] px-3 text-[14px] text-side-2 no-underline hover:text-side-ink"
          >
            <Search size={16} aria-hidden="true" />
            <span className="flex-1">Search</span>
            <kbd className="rounded font-[inherit] border border-[#4a4238] px-1.5 text-[13px] text-side-2">Ctrl K</kbd>
          </Link>

          <ul className="flex flex-col gap-0.5">
            {NAV.map(item => {
              const active = isActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex h-10 items-center gap-3 rounded-md px-3 text-[14px] font-medium no-underline transition-colors ${
                      active ? 'bg-side-active text-side-ink' : 'text-side-2 hover:bg-side-hover hover:text-side-ink'
                    }`}
                  >
                    {item.icon}
                    {item.label}
                    {dot(item)}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-auto flex flex-col gap-2 border-t border-[#38312a] pt-4">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-9 items-center gap-2 rounded-md px-1.5 text-[14px] text-side-ink no-underline hover:text-white"
            >
              View the site <ArrowUpRight size={15} aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={signOut}
              className="flex h-9 items-center gap-2 rounded-md px-1.5 text-left text-[14px] text-side-2 hover:text-side-ink"
            >
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Phone top bar */}
          <header className="sticky top-0 z-30 flex items-center justify-between bg-side py-1.5 pl-4 pr-1.5 text-side-ink lg:hidden">
            <Link href="/admin" className="flex items-center gap-2.5 text-side-ink no-underline">
              <CrossMark size={22} />
              <span className="font-reading text-[16px] font-medium">LWNRA</span>
            </Link>
            <Link
              href="/admin/devotionals?search=1"
              aria-label="Search devotionals"
              className="grid h-11 w-11 place-items-center rounded-md text-side-ink"
            >
              <Search size={20} aria-hidden="true" />
            </Link>
          </header>

          {paused && pathname !== '/admin/system' && (
            <Link
              href="/admin/system#pause"
              className="flex items-center justify-center gap-2 bg-attn-wash px-4 py-2.5 text-center text-[14px] font-medium text-attn no-underline hover:underline"
            >
              <span className="h-2 w-2 flex-none rounded-full bg-attn-mark" aria-hidden="true" />
              The site is paused for readers. Turn it back on in System.
            </Link>
          )}

          <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pb-28 pt-6 sm:px-8 sm:pt-9 lg:px-10 lg:pb-12">
            {children}
          </main>
        </div>

        {/* Phone tab bar */}
        <nav
          aria-label="Admin"
          className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[#38312a] bg-side px-1 pb-[max(6px,env(safe-area-inset-bottom))] pt-0.5 lg:hidden"
        >
          {NAV.slice(0, 3).map(item => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-medium no-underline ${
                  active ? 'text-side-ink' : 'text-side-2'
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(o => !o)}
            aria-expanded={moreOpen}
            aria-controls="admin-more"
            className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-medium ${
              moreOpen || NAV.slice(3).some(i => isActive(pathname, i)) ? 'text-side-ink' : 'text-side-2'
            }`}
          >
            <span className="relative">
              <Ellipsis size={18} aria-hidden="true" />
              {systemNeedsAttention && <span className="absolute -right-1 top-0 h-2 w-2 rounded-full bg-attn-mark" aria-hidden="true" />}
            </span>
            More
            {systemNeedsAttention && <span className="sr-only">, 1 item needs attention</span>}
          </button>
        </nav>

        {moreOpen && (
          <div className="fixed inset-0 z-30 lg:hidden" onClick={() => setMoreOpen(false)}>
            <div className="absolute inset-0 bg-black/30" aria-hidden="true" />
            <div
              id="admin-more"
              onClick={e => e.stopPropagation()}
              className="absolute inset-x-0 bottom-[62px] rounded-t-xl border-t border-rule bg-surface px-2 pb-2 pt-2 shadow-[0_-8px_24px_rgba(43,38,32,0.12)]"
            >
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[14px] font-semibold">More</span>
                <button type="button" onClick={() => setMoreOpen(false)} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-md text-ink-2">
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <ul className="flex flex-col">
                {NAV.slice(3).map(item => (
                  <li key={item.href}>
                    <Link href={item.href} className="flex min-h-12 items-center gap-3 rounded-md px-3 text-[15px] text-ink no-underline hover:bg-paper">
                      {item.icon}
                      {item.label}
                      {dot(item)}
                    </Link>
                  </li>
                ))}
                <li>
                  <a href="/" target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-3 rounded-md px-3 text-[15px] text-ink no-underline hover:bg-paper">
                    <ArrowUpRight size={18} aria-hidden="true" /> View the site
                  </a>
                </li>
                <li>
                  <button type="button" onClick={signOut} className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left text-[15px] text-ink hover:bg-paper">
                    <LogOut size={18} aria-hidden="true" /> Sign out
                  </button>
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </ToastProvider>
  );
}
