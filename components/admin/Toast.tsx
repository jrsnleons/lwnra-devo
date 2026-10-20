"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertCircle, Check, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';
type ShowToast = (message: string, type?: ToastType) => void;

const ToastContext = createContext<ShowToast>(() => {});

export function useToast(): ShowToast {
  return useContext(ToastContext);
}

const tones: Record<ToastType, string> = {
  success: 'border-[#bcd9c6] bg-ok-wash text-ok',
  error: 'border-[#ecc2bd] bg-bad-wash text-bad',
  info: 'border-rule-2 bg-surface text-ink',
};
const icons: Record<ToastType, React.ReactNode> = {
  success: <Check size={16} aria-hidden="true" />,
  error: <AlertCircle size={16} aria-hidden="true" />,
  info: <Info size={16} aria-hidden="true" />,
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ message: string; type: ToastType; id: number } | null>(null);

  const show = useCallback<ShowToast>((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    // Errors stay until dismissed; they usually need reading.
    if (toast.type === 'error') return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-[200] flex justify-center lg:inset-x-auto lg:bottom-auto lg:right-6 lg:top-6">
        {toast && (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`a-toast pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border px-4 py-3 text-[14px] shadow-[0_8px_24px_rgba(43,38,32,0.12)] ${tones[toast.type]}`}
          >
            <span className="mt-0.5 flex-none">{icons[toast.type]}</span>
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss"
              className="-m-1 flex-none rounded p-1 opacity-70 hover:opacity-100"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
