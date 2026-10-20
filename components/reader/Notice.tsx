"use client";

import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

// One short message at a time ("Saved", "Link copied"), read out politely by
// screen readers and cleared after a few seconds.
const NoticeContext = createContext<(message: string) => void>(() => {});

export function useNotice() {
  return useContext(NoticeContext);
}

export function NoticeProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState('');
  const [key, setKey] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((m: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(m);
    setKey(k => k + 1);
    timer.current = setTimeout(() => setMessage(''), 3200);
  }, []);

  return (
    <NoticeContext.Provider value={notify}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 md:bottom-8"
      >
        {message && (
          <p key={key} className="r-toast max-w-[440px] rounded-lg bg-r-ink px-4 py-2.5 text-center text-[14px] text-r-bg shadow-[0_6px_24px_rgba(0,0,0,0.18)]">
            {message}
          </p>
        )}
      </div>
    </NoticeContext.Provider>
  );
}
