import { readerFontVars } from './fonts';

/** What readers see while the site is paused from the admin. */
export default function Maintenance({ message }: { message: string }) {
  return (
    <div className={`reader ${readerFontVars} grid min-h-dvh place-items-center bg-r-bg px-6 py-16 text-r-ink`}>
      <main className="r-rise flex max-w-[440px] flex-col items-center gap-5 text-center">
        <svg width={34} height={34} viewBox="0 0 22 22" aria-hidden="true" className="r-breathe">
          <path d="M11 2v18M5 8h12" stroke="var(--r-gold)" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </svg>
        <p className="font-r-sans text-[13px] font-medium uppercase tracking-[0.14em] text-r-gold-ink">Living Word NRA</p>
        <h1 className="font-r-serif text-[30px] font-medium leading-tight tracking-[-0.01em]">We’ll be right back</h1>
        <p className="font-r-serif text-[18px] leading-relaxed text-r-ink-2">
          {message || 'We’re making a few improvements to the devotionals. Please check back again soon.'}
        </p>
        <p className="mt-2 text-[14px] text-r-ink-2">Thank you for your patience.</p>
      </main>
    </div>
  );
}
