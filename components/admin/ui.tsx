import React from 'react';

// Small shared pieces for the admin. Class helpers instead of components where
// the same look has to sit on a <button>, a <Link> and an <a>.

type Variant = 'default' | 'primary' | 'ghost' | 'danger';

const base =
  'inline-flex items-center justify-center gap-2 rounded-md border font-medium whitespace-nowrap transition-[color,background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';
const variants: Record<Variant, string> = {
  default: 'border-rule-2 bg-surface text-ink hover:bg-white hover:border-[#bfb3a1]',
  primary: 'border-ink bg-ink text-[#fbf8f2] hover:bg-[#3d362e] hover:border-[#3d362e]',
  ghost: 'border-transparent bg-transparent text-ink-2 hover:text-ink hover:bg-neutral-wash',
  danger: 'border-bad bg-bad text-white hover:bg-[#962219] hover:border-[#962219]',
};
const sizes = { md: 'h-9 px-3.5 text-[14px]', sm: 'h-8 px-3 text-[13px]' };

export function btn(variant: Variant = 'default', size: 'md' | 'sm' = 'md', extra = ''): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}

export const field =
  'w-full rounded-md border border-rule-2 bg-white px-3 py-2 text-[14px] text-ink focus:border-gold-ink focus:outline-none focus:ring-[3px] focus:ring-[#ead9b5] focus-visible:outline-none';

export const label = 'text-[14px] font-semibold text-ink';
export const hint = 'text-[13px] text-ink-2';

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="font-reading text-[28px] font-medium leading-tight tracking-[-0.01em] text-ink sm:text-[30px]">{title}</h1>
        {description && <p className="max-w-[68ch] text-[15px] text-ink-2">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function SectionTitle({ id, children, aside }: { id?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id={id} className="text-[16px] font-semibold text-ink">{children}</h2>
      {aside}
    </div>
  );
}

export function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-lg border border-rule bg-surface ${className}`}>{children}</div>;
}

type TagTone = 'ok' | 'attn' | 'bad' | 'neutral' | 'outline' | 'gold';
const tagTones: Record<TagTone, string> = {
  ok: 'bg-ok-wash text-ok',
  attn: 'bg-attn-wash text-attn',
  bad: 'bg-bad-wash text-bad',
  neutral: 'bg-neutral-wash text-ink-2',
  outline: 'border border-rule-2 text-ink',
  gold: 'bg-gold-wash text-gold-ink',
};

export function Tag({ tone = 'neutral', children, icon }: { tone?: TagTone; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <span className={`inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded px-2 text-[13px] font-medium ${tagTones[tone]}`}>
      {icon}
      {children}
    </span>
  );
}

export function Meter({ value, tone = 'ink', label: ariaLabel }: { value: number; tone?: 'ink' | 'attn' | 'bad'; label: string }) {
  const color = tone === 'attn' ? 'bg-attn-mark' : tone === 'bad' ? 'bg-bad' : 'bg-ink';
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-[#ebe4d8]" role="img" aria-label={ariaLabel}>
      <span className={`block h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-rule-2 px-6 py-12 text-center">
      <p className="font-reading text-[17px] text-ink">{title}</p>
      {children && <div className="max-w-[48ch] text-[14px] text-ink-2">{children}</div>}
    </div>
  );
}
