import Link from 'next/link';

/** Shown only to a signed-in admin while readers see the "back soon" page. */
export default function PausedBanner() {
  return (
    <div role="status" className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-[#7a2c12] px-4 py-2 text-center text-[14px] text-white">
      <span>The site is paused. Readers see the “We’ll be right back” page.</span>
      <Link href="/admin/system#pause" className="font-semibold text-white underline underline-offset-2">Turn it back on</Link>
    </div>
  );
}
