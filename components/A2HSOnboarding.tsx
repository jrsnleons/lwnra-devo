"use client";

import SheetHandle from '@/components/reader/SheetHandle';
import React, { useEffect, useRef, useState } from 'react';
import { Share, Smartphone, SquarePlus, X } from 'lucide-react';
import { KEYS, readString } from './reader/storage';
import { detectInAppBrowser } from '@/lib/inAppBrowser';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED = 'lwnra_a2hs_dismissed';
const isDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED) === 'true';
  } catch {
    return false;
  }
};
const dismiss = () => {
  try {
    localStorage.setItem(DISMISSED, 'true');
  } catch {}
};

/**
 * Offers to add the site to the home screen: the browser's own install prompt
 * where there is one (Chrome, Edge, Android), and short steps for Safari. The
 * reader menu can ask for it any time with the `lwnra-trigger-install` event.
 */
export default function A2HSOnboarding() {
  const [showBanner, setShowBanner] = useState(false);
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const steps = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    const safari = /^((?!chrome|android).)*safari/i.test(ua);
    const installed = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    // On a first visit the welcome is enough; offer the home screen next time.
    const firstVisit = readString(KEYS.welcome) === null;
    setIsIOS(ios);
    setStandalone(installed);
    // Facebook/Instagram/Messenger can't install: InAppBrowserNote suggests Safari or Chrome instead.
    if (detectInAppBrowser(navigator.userAgent)) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallPromptEvent);
      if (!installed && !firstVisit && !isDismissed()) setShowBanner(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);

    // Safari never fires beforeinstallprompt, so offer the steps after a moment.
    const timer = !installed && !firstVisit && !isDismissed() && (ios || safari) ? setTimeout(() => setShowBanner(true), 3000) : undefined;
    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onPrompt);
    };
  }, []);

  const install = async () => {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === 'accepted') {
        setShowBanner(false);
        dismiss();
      }
      setDeferred(null);
    } else {
      steps.current?.showModal();
    }
  };

  useEffect(() => {
    const onTrigger = () => void install();
    window.addEventListener('lwnra-trigger-install', onTrigger);
    return () => window.removeEventListener('lwnra-trigger-install', onTrigger);
  });

  if (standalone) return null;

  const closeAll = () => {
    steps.current?.close();
    setShowBanner(false);
    dismiss();
  };

  return (
    <>
      {showBanner && (
        <div
          role="region"
          aria-label="Add to home screen"
          className="fixed inset-x-4 bottom-[calc(80px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-r-line bg-r-raised py-3 pl-4 pr-2 text-r-ink shadow-[0_10px_40px_rgba(0,0,0,0.12)] md:inset-x-auto md:bottom-6 md:right-6"
        >
          <Smartphone size={20} aria-hidden="true" className="flex-none text-r-gold-ink" />
          <p className="min-w-0 flex-1 text-[14px] leading-snug">
            <span className="font-medium">Keep this on your home screen.</span>{' '}
            <span className="text-r-ink-2">It opens like an app and works offline.</span>
          </p>
          <button type="button" onClick={install} className="h-11 flex-none rounded-lg bg-r-ink px-3.5 text-[14px] font-medium text-r-bg">
            {deferred ? 'Install' : 'Show me'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowBanner(false);
              dismiss();
            }}
            aria-label="Not now"
            className="flex h-11 w-9 flex-none items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-wash hover:text-r-ink"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      <dialog
        ref={steps}
        aria-labelledby="a2hs-title"
        onClick={e => {
          if (e.target === steps.current) steps.current?.close();
        }}
        className="m-auto mb-0 w-full max-w-none rounded-t-2xl border border-r-line bg-r-raised p-0 text-r-ink backdrop:bg-black/40 md:mb-auto md:max-w-[420px] md:rounded-xl"
      >
        <SheetHandle targetRef={steps} onDismiss={() => steps.current?.close()} className="mt-1" />
        <div className="flex flex-col gap-5 px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-1 md:pb-5 md:pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="a2hs-title" className="font-r-serif text-[20px] font-medium">Add to your home screen</h2>
            <button type="button" onClick={() => steps.current?.close()} aria-label="Close" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-wash hover:text-r-ink">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <ol className="m-0 flex list-none flex-col gap-3.5 p-0 text-[15px] leading-relaxed">
            {(isIOS
              ? [
                  <>Tap <strong className="inline-flex items-center gap-1 font-medium">Share <Share size={15} aria-hidden="true" /></strong> in Safari’s toolbar.</>,
                  <>Scroll down and choose <strong className="inline-flex items-center gap-1 font-medium">Add to Home Screen <SquarePlus size={15} aria-hidden="true" /></strong>.</>,
                  <>Tap <strong className="font-medium">Add</strong>.</>,
                ]
              : [
                  <>Open your browser’s menu, usually the <strong className="font-medium">three dots</strong>.</>,
                  <>Choose <strong className="font-medium">Add to Home screen</strong> or <strong className="font-medium">Install app</strong>.</>,
                  <>Confirm with <strong className="font-medium">Add</strong> or <strong className="font-medium">Install</strong>.</>,
                ]
            ).map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="tnum flex h-6 w-6 flex-none items-center justify-center rounded-full bg-r-seg text-[13px] font-semibold text-r-gold-ink">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <button type="button" onClick={closeAll} className="h-11 rounded-lg bg-r-ink text-[15px] font-medium text-r-bg">
            Done
          </button>
        </div>
      </dialog>
    </>
  );
}
