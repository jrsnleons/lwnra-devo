"use client";

/** What readers see if a page can't load, instead of a raw error. */
export default function ReaderError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="reader grid min-h-dvh place-items-center bg-r-bg px-6 py-16 text-r-ink">
      <main className="flex max-w-[440px] flex-col items-center gap-5 text-center">
        <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-r-gold-ink">Living Word NRA</p>
        <h1 className="text-[28px] font-medium leading-tight">This page didn’t load</h1>
        <p className="text-[17px] leading-relaxed text-r-ink-2">
          Something went wrong on our side. Please try again in a moment. You can also find the devotionals on our{' '}
          <a href="https://www.facebook.com/lwnra" rel="noopener" className="underline underline-offset-2">Facebook page</a>.
        </p>
        <button type="button" onClick={reset} className="mt-1 h-11 rounded-full border border-current px-6 text-[15px]">Try again</button>
      </main>
    </div>
  );
}
