"use client";

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useReportWebVitals } from 'next/web-vitals';
import { track } from '@/lib/analytics/client';
import { VITAL_NAMES } from '@/lib/analytics/shared';

const MAX_ERRORS_PER_LOAD = 3;
let errorsSent = 0;

// Stable reference, as Next asks, so each metric is reported once.
function reportVital(metric: { name: string; value: number }) {
  if ((VITAL_NAMES as readonly string[]).includes(metric.name)) {
    track('vital', { name: metric.name, value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value) });
  }
}

function reportError(kind: string, message: string, source?: string) {
  if (errorsSent >= MAX_ERRORS_PER_LOAD) return;
  // Only our own scripts: browser extensions and in-app browsers inject noise.
  if (source && !source.startsWith(location.origin)) return;
  if (/ResizeObserver loop/.test(message)) return;
  errorsSent++;
  const where = source ? ` @ ${source.replace(location.origin, '')}` : '';
  track('error', { name: kind, detail: `${message}${where}`.slice(0, 500) });
}

/**
 * Page views, reading to the end, real-visit page speed and script errors,
 * for the admin dashboard. Renders nothing.
 */
export default function Tracker() {
  const pathname = usePathname();
  useReportWebVitals(reportVital);

  // A page view per route, after the page has rendered its devotional id.
  useEffect(() => {
    const opened = Date.now();
    const t = setTimeout(() => track('page_view'), 0);

    // "Read to the end": the reader scrolled within a screen of the bottom of a devotional.
    let done = false;
    const onScroll = () => {
      if (done || !document.querySelector('[data-devotional-id]')) return;
      const bottom = window.scrollY + window.innerHeight;
      if (bottom >= document.documentElement.scrollHeight - window.innerHeight * 0.5) {
        done = true;
        track('read_complete', { value: Math.round((Date.now() - opened) / 1000) });
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener('scroll', onScroll);
    };
  }, [pathname]);

  useEffect(() => {
    const onError = (e: ErrorEvent) => reportError('error', e.message || 'Script error', e.filename);
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason as { message?: string } | undefined;
      reportError('promise', r?.message || String(e.reason));
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return null;
}
