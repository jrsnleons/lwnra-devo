import React from 'react';

const GOLD = '#c9a96e';

export function Cross({ size = 10, color = GOLD, opacity = 0.5 }: { size?: number; color?: string; opacity?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" fill="none" style={{ opacity }}>
      <path d="M5 0v10M0 5h10" stroke={color} strokeWidth="1.2" />
    </svg>
  );
}

export function SectionLabel({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2.5 mb-4">
      <span className="text-[#c9a96e] opacity-80">{icon}</span>
      <span className="text-[9px] tracking-[0.28em] uppercase font-sans text-[#9ca3af] dark:text-[#8a9ab0]">
        {label}
      </span>
      <div className="flex-1 h-px bg-[#e5e7eb] dark:bg-[#2a2e3a]" />
    </div>
  );
}
