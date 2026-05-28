import { prisma } from '@/lib/db';
import {
  BookOpen,
  BookText,
  HelpCircle,
  Sparkles,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  AlertTriangle
} from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import { Cross, SectionLabel } from './DashboardComponents';
import Link from 'next/link';

const GOLD = '#c9a96e';

export const revalidate = 3600;

interface PageProps {
  searchParams: Promise<{ id?: string }>;
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const { id } = await searchParams;
  
  let currentDevotional;
  if (id) {
    currentDevotional = await prisma.devotional.findUnique({
      where: { id }
    });
  }

  if (!currentDevotional) {
    currentDevotional = await prisma.devotional.findFirst({
      orderBy: { createdTime: 'desc' }
    });
  }

  const olderDev = await prisma.devotional.findFirst({
    where: { createdTime: { lt: currentDevotional?.createdTime || new Date() } },
    orderBy: { createdTime: 'desc' }
  });

  const newerDev = await prisma.devotional.findFirst({
    where: { createdTime: { gt: currentDevotional?.createdTime || new Date() } },
    orderBy: { createdTime: 'asc' }
  });

  const statusRecord = await prisma.systemMeta.findUnique({
    where: { key: 'FB_TOKEN_STATUS' }
  });
  const tokenStatus = statusRecord?.value || 'ACTIVE';

  if (!currentDevotional) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#faf8f4] dark:bg-[#0c0b09]">
        <div className="text-center space-y-3">
          <Cross size={16} color={GOLD} opacity={0.4} />
          <p className="text-sm italic font-serif text-[#5a5550]">No devotionals found.</p>
        </div>
      </div>
    );
  }

  const formattedDate = new Date(currentDevotional.createdTime).toLocaleDateString('en-PH', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Manila'
  });

  const olderUrl = olderDev ? `/?id=${olderDev.id}` : null;
  const newerUrl = newerDev ? `/?id=${newerDev.id}` : null;

  return (
    <main className="min-h-screen transition-colors duration-300 bg-[#faf8f4] dark:bg-[#0c0b09] text-[#1a1612] dark:text-[#e8e0d0] font-serif">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#c9a96e]/30 to-transparent" />
      
      <div 
        className="fixed inset-0 pointer-events-none opacity-[0.025]" 
        style={{
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          backgroundSize: '128px',
        }}
      />

      <div className="max-w-xl mx-auto px-4 sm:px-5 py-8 sm:py-10 space-y-6 sm:space-y-8 relative">
        <header className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-[9px] tracking-[0.3em] uppercase text-[#c9a96e] font-sans">Daily Word</p>
            <h1 className="text-2xl font-normal leading-tight">
              LWNRA<br /><span className="italic text-[#c9a96e]">Devotionals</span>
            </h1>
          </div>
          <div className="mt-1"><ThemeToggle /></div>
        </header>

        {tokenStatus === 'EXPIRED' && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-sm bg-red-900/10 border border-red-900/20 text-[#c46b6b]">
            <AlertTriangle size={13} />
            <p className="text-[10px] tracking-[0.18em] uppercase font-sans">Sync Offline</p>
          </div>
        )}

        {/* ── High-Performance Navigation ──────────────────────────────────── */}
        <nav className="flex items-center justify-between px-2 py-2 rounded-sm border border-[#e8e3da] dark:border-[#1e1c18] bg-white dark:bg-[#111009] shadow-sm">
          {olderUrl ? (
            <Link 
              href={olderUrl} 
              prefetch={true} 
              className="p-4 rounded-sm hover:bg-[#c9a96e]/5 transition-colors text-[#8a7f72] dark:text-[#6b6560]"
              title="Previous (Older)"
            >
              <ChevronLeft size={20} />
            </Link>
          ) : (
            <div className="p-4 opacity-10 cursor-not-allowed" title="No older devotionals">
              <ChevronLeft size={20} />
            </div>
          )}

          <div className="text-center py-1">
            <p className="text-[9px] tracking-[0.25em] uppercase text-[#c9a96e] font-sans mb-0.5">
              {!newerDev ? "Daily Word" : "Archived Word"}
            </p>
            <p className="text-xs font-sans text-[#8a7f72] dark:text-[#6b6560] font-medium">{formattedDate}</p>
          </div>

          {newerUrl ? (
            <Link 
              href={newerUrl} 
              prefetch={true} 
              className="p-4 rounded-sm hover:bg-[#c9a96e]/5 transition-colors text-[#8a7f72] dark:text-[#6b6560]"
              title="Next (Newer)"
            >
              <ChevronRight size={20} />
            </Link>
          ) : (
            <div className="p-4 opacity-10 cursor-not-allowed" title="No newer devotionals">
              <ChevronRight size={20} />
            </div>
          )}
        </nav>

        <article className="rounded-sm overflow-hidden border border-[#e8e3da] dark:border-[#1e1c18] bg-white dark:bg-[#111009] shadow-md">
          <div className="h-px bg-gradient-to-r from-transparent via-[#c9a96e]/20 to-transparent" />
          <div className="px-6 py-8 space-y-8">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[9px] tracking-[0.25em] uppercase text-[#c4b8a8] dark:text-[#3a3530] font-sans">Reflection</p>
                <h2 className="text-2xl font-normal leading-snug italic">{currentDevotional.title}</h2>
              </div>
              <a href={currentDevotional.permalinkUrl} target="_blank" rel="noopener noreferrer" className="p-2 border border-[#e8e3da] dark:border-[#1e1c18] text-[#c4b8a8] dark:text-[#3a3530] rounded-sm hover:bg-[#c9a96e]/5 transition-colors">
                <ExternalLink size={13} />
              </a>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-[#e8e3da] dark:bg-[#1e1c18]" />
              <Cross size={8} color={GOLD} opacity={0.4} />
              <div className="flex-1 h-px bg-[#e8e3da] dark:bg-[#1e1c18]" />
            </div>

            {currentDevotional.scripture && (
              <section>
                <SectionLabel icon={<BookOpen size={13} />} label="Scripture" />
                <p className="text-base text-[#c9a96e] mb-4">{currentDevotional.scripture}</p>
                {currentDevotional.verses.length > 0 && (
                  <div className="space-y-3">
                    {currentDevotional.verses.map((v, i) => (
                      <p key={i} className="text-sm leading-relaxed pl-4 italic border-l-2 border-[#c9a96e]/20 text-[#8a7f72] dark:text-[#6b6560] bg-[#f5f0e8] dark:bg-[#0f0e0b] p-3 rounded-[1px]">
                        {v}
                      </p>
                    ))}
                  </div>
                )}
              </section>
            )}

            {currentDevotional.reflectionQuestions.length > 0 && (
              <section>
                <SectionLabel icon={<HelpCircle size={13} />} label="Reflect" />
                <ol className="space-y-3">
                  {currentDevotional.reflectionQuestions.map((q, i) => (
                    <li key={i} className="text-sm leading-relaxed flex gap-3 text-[#8a7f72] dark:text-[#6b6560]">
                      <span className="text-[10px] w-4 text-right text-[#c9a96e] font-sans opacity-70">{i + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <section>
              <SectionLabel icon={<BookText size={13} />} label="Exposition" />
              <div className="text-sm leading-[1.9] space-y-4 whitespace-pre-line text-[#8a7f72] dark:text-[#6b6560]">
                {currentDevotional.content}
              </div>
            </section>

            <section>
              <SectionLabel icon={<Sparkles size={13} />} label="Prayer" />
              <blockquote className="px-5 py-4 border border-[#e8e3da] dark:border-[#1e1c18] border-l-2 border-l-[#c9a96e]/70 bg-[#fdf8ef] dark:bg-[#0f0e0b] italic text-sm text-[#8a7f72] dark:text-[#6b6560] rounded-sm">
                "{currentDevotional.prayer}"
              </blockquote>
            </section>
          </div>

          <div className="h-px bg-[#e8e3da] dark:bg-[#1e1c18]" />
          <div className="px-6 py-3 flex items-center justify-between bg-[#f5f0e8] dark:bg-[#0f0e0b]">
            <p className="text-[9px] tracking-[0.2em] uppercase font-sans text-[#c4b8a8] dark:text-[#3a3530]">LWNRA · Daily Word</p>
            <Cross size={8} color={GOLD} opacity={0.3} />
          </div>
        </article>
      </div>
    </main>
  );
}
