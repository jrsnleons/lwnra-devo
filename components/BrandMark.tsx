import React from 'react';

/**
 * The Living Word NRA mark: a Latin cross with a ring at the crossing. The long
 * lower stem keeps it reading as a cross rather than a crosshair. Below 28px
 * the small flared ends are dropped and the strokes thicken so it stays crisp.
 * The same geometry draws the app icons (public/icons) and the share images.
 */
export const MARK_FULL = {
  stem: 'M32 7v51M15 24h34',
  stemWidth: 4,
  ring: { cx: 32, cy: 24, r: 10.5, width: 2.4 },
  ends: 'M28 7h8M15 20v8M49 20v8M26.5 58h11',
  endsWidth: 2.4,
};

export const MARK_SMALL = {
  stem: 'M32 5v55M13 24h38',
  stemWidth: 7,
  ring: { cx: 32, cy: 24, r: 12, width: 4.5 },
};

export default function BrandMark({ size = 22, color = 'var(--r-gold, #c9a96e)', className }: { size?: number; color?: string; className?: string }) {
  const small = size < 28;
  const m = small ? MARK_SMALL : MARK_FULL;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <g stroke={color} fill="none">
        <path d={m.stem} strokeWidth={m.stemWidth} />
        <circle cx={m.ring.cx} cy={m.ring.cy} r={m.ring.r} strokeWidth={m.ring.width} />
        {!small && <path d={MARK_FULL.ends} strokeWidth={MARK_FULL.endsWidth} strokeLinecap="round" />}
      </g>
    </svg>
  );
}
