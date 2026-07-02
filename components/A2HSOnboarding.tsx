"use client";

import React, { useState, useEffect } from 'react';
import { X, Smartphone, ArrowUpFromLine, PlusSquare, Monitor, Check } from 'lucide-react';

export default function A2HSOnboarding() {
  const [showBanner, setShowBanner] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [deviceInfo, setDeviceInfo] = useState({
    isIOS: false,
    isSafari: false,
    isAndroid: false,
    isStandalone: false,
  });

  useEffect(() => {
    // 1. Detect standalone mode
    const checkStandalone = () => {
      const isStandaloneMedia = window.matchMedia('(display-mode: standalone)').matches;
      const isIOSStandalone = (window.navigator as any).standalone === true;
      return isStandaloneMedia || isIOSStandalone;
    };

    // 2. Detect device and browser type
    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
    const isAndroid = /android/.test(ua);
    const isStandalone = checkStandalone();

    setDeviceInfo({ isIOS, isSafari, isAndroid, isStandalone });

    // 3. Listen for native PWA install prompt (supported on Android/Chrome/Edge/Desktop Chrome)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // If native installation is supported and not standalone and not dismissed, show banner
      const isDismissed = localStorage.getItem('lwnra_a2hs_dismissed') === 'true';
      if (!isStandalone && !isDismissed) {
        setShowBanner(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // 4. For iOS/Safari (which doesn't support beforeinstallprompt) or other browsers where we can prompt manually
    const isDismissed = localStorage.getItem('lwnra_a2hs_dismissed') === 'true';
    if (!isStandalone && !isDismissed) {
      // If iOS, or if prompt didn't fire but we still want to show A2HS help banner
      // Delay slightly for premium feel
      const timer = setTimeout(() => {
        // Only show if the event didn't already fire (handled above) or if it's iOS
        if (isIOS || isSafari) {
          setShowBanner(true);
        }
      }, 3000);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      };
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  useEffect(() => {
    const handleTriggerInstall = () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
      } else {
        setShowModal(true);
      }
    };
    window.addEventListener('lwnra-trigger-install', handleTriggerInstall);
    return () => {
      window.removeEventListener('lwnra-trigger-install', handleTriggerInstall);
    };
  }, [deferredPrompt]);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      // Trigger native Chrome/Android installation dialog
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowBanner(false);
        localStorage.setItem('lwnra_a2hs_dismissed', 'true');
      }
      setDeferredPrompt(null);
    } else {
      // Show custom visual instructions modal
      setShowModal(true);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem('lwnra_a2hs_dismissed', 'true');
  };

  if (deviceInfo.isStandalone) return null;
  if (!showBanner && !showModal) return null;

  return (
    <>
      {/* Floating Glassmorphic Install Banner */}
      {showBanner && (
        <div className="fixed bottom-4 left-4 right-4 z-40 max-w-md mx-auto animate-fade-in-up md:left-auto md:right-4 md:bottom-6">
          <div className="relative p-4 pr-10 rounded-xl border border-[#e8e3da]/80 dark:border-[#2a2520] bg-white/95 dark:bg-[#161411]/95 backdrop-blur-md shadow-2xl flex items-center gap-4 transition-all duration-300">
            
            <div className="w-10 h-10 rounded-lg bg-[#c9a96e]/10 flex items-center justify-center text-[#c9a96e] shrink-0">
              <Smartphone size={20} className="animate-pulse" />
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-semibold font-sans uppercase tracking-wider text-[#c9a96e] mb-0.5">
                Add to Home Screen
              </h4>
              <p className="text-[11px] font-sans text-[#8a7f72] dark:text-[#a49888] leading-tight">
                Install Reflections of Grace for quick, offline access & reading.
              </p>
            </div>

            <div className="flex items-center shrink-0">
              <button
                onClick={handleInstallClick}
                className="text-[10px] font-sans font-semibold tracking-wider uppercase bg-[#c9a96e] hover:bg-[#b09158] text-white px-3 py-1.5 rounded-md shadow-sm transition-all duration-200 cursor-pointer active:scale-95 whitespace-nowrap"
              >
                {deferredPrompt ? 'Install' : 'Add App'}
              </button>
            </div>

            <button
              onClick={handleDismiss}
              className="absolute top-2 right-2 p-1.5 hover:bg-[#c9a96e]/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-md transition-colors cursor-pointer"
              aria-label="Dismiss"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Instruction Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setShowModal(false)}
          />

          {/* Modal Container */}
          <div className="relative w-full max-w-sm rounded-xl border border-[#e8e3da] dark:border-[#2a2520] bg-[#faf8f4] dark:bg-[#161411] shadow-2xl overflow-hidden p-6 animate-scale-in">
            
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 p-1 hover:bg-[#c9a96e]/10 text-gray-500 rounded-md transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>

            <div className="text-center space-y-2 mb-6">
              <div className="w-12 h-12 rounded-full bg-[#c9a96e]/10 flex items-center justify-center text-[#c9a96e] mx-auto">
                <Smartphone size={24} />
              </div>
              <h3 className="text-base font-normal font-sans tracking-wide">
                How to Add to Home Screen
              </h3>
              <p className="text-xs text-[#8a7f72] dark:text-[#a49888] font-sans">
                Follow these simple steps on your browser to install the app.
              </p>
            </div>

            {/* Instruction Steps */}
            <div className="space-y-4">
              {deviceInfo.isIOS ? (
                <>
                  {/* iOS Safari Steps */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-5 h-5 rounded-full bg-[#c9a96e]/20 text-[#c9a96e] text-[10px] font-sans font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </div>
                    <p className="text-xs font-sans text-[#5a5550] dark:text-[#d4cdbf] leading-relaxed">
                      Tap the <strong className="font-semibold text-[#c9a96e] inline-flex items-center gap-1">Share <ArrowUpFromLine size={13} className="inline inline-block" /></strong> button in Safari&apos;s bottom browser bar.
                    </p>
                  </div>
                  <div className="flex items-start gap-3.5">
                    <div className="w-5 h-5 rounded-full bg-[#c9a96e]/20 text-[#c9a96e] text-[10px] font-sans font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </div>
                    <p className="text-xs font-sans text-[#5a5550] dark:text-[#d4cdbf] leading-relaxed">
                      Scroll down the options list and select <strong className="font-semibold text-[#c9a96e] inline-flex items-center gap-1">Add to Home Screen <PlusSquare size={13} className="inline inline-block" /></strong>.
                    </p>
                  </div>
                  <div className="flex items-start gap-3.5">
                    <div className="w-5 h-5 rounded-full bg-[#c9a96e]/20 text-[#c9a96e] text-[10px] font-sans font-bold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </div>
                    <p className="text-xs font-sans text-[#5a5550] dark:text-[#d4cdbf] leading-relaxed">
                      Tap <strong className="font-semibold text-[#c9a96e]">Add</strong> in the top right corner to install.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* Other Device Steps (Android/Desktop manually) */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-5 h-5 rounded-full bg-[#c9a96e]/20 text-[#c9a96e] text-[10px] font-sans font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </div>
                    <p className="text-xs font-sans text-[#5a5550] dark:text-[#d4cdbf] leading-relaxed">
                      Click the browser menu button (typically <strong className="font-semibold text-[#c9a96e]">three dots</strong> in top right or bottom bar).
                    </p>
                  </div>
                  <div className="flex items-start gap-3.5">
                    <div className="w-5 h-5 rounded-full bg-[#c9a96e]/20 text-[#c9a96e] text-[10px] font-sans font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </div>
                    <p className="text-xs font-sans text-[#5a5550] dark:text-[#d4cdbf] leading-relaxed">
                      Select <strong className="font-semibold text-[#c9a96e]">Add to Home screen</strong> or <strong className="font-semibold text-[#c9a96e]">Install app</strong>.
                    </p>
                  </div>
                  <div className="flex items-start gap-3.5">
                    <div className="w-5 h-5 rounded-full bg-[#c9a96e]/20 text-[#c9a96e] text-[10px] font-sans font-bold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </div>
                    <p className="text-xs font-sans text-[#5a5550] dark:text-[#d4cdbf] leading-relaxed">
                      Confirm by tapping <strong className="font-semibold text-[#c9a96e]">Add</strong> or <strong className="font-semibold text-[#c9a96e]">Install</strong>.
                    </p>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => {
                setShowModal(false);
                setShowBanner(false);
                localStorage.setItem('lwnra_a2hs_dismissed', 'true');
              }}
              className="mt-6 w-full py-2 bg-[#c9a96e] hover:bg-[#b09158] text-white text-xs font-sans font-semibold tracking-wider uppercase rounded-md shadow-sm transition-all duration-200 cursor-pointer active:scale-95 flex items-center justify-center gap-1.5"
            >
              <Check size={14} /> Got it, thank you
            </button>
          </div>
        </div>
      )}
    </>
  );
}
