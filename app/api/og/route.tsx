import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MARK_FULL, MARK_SMALL } from '@/components/BrandMark';
import { formatLongDate } from '@/lib/format/date';
import { asStringList } from '@/lib/stringList';

export const runtime = 'nodejs';

// ── Fonts ───────────────────────────────────────────────────────────────────
// Satori (next/og) can't use next/font, so the cards read static Literata and
// Hanken Grotesk instances (Latin subsets, in public/fonts) from disk once per
// cold start. If a read fails the image still renders in the fallback face.
type Font = { name: string; data: ArrayBuffer; style: 'normal' | 'italic'; weight: 400 | 500 | 600 };
let fontCache: Font[] | null = null;

async function loadFonts(): Promise<Font[] | null> {
  if (fontCache) return fontCache;
  const dir = join(process.cwd(), 'public', 'fonts');
  const files: [string, string, Font['style'], Font['weight']][] = [
    ['Literata-Regular.ttf', 'Literata', 'normal', 400],
    ['Literata-Medium.ttf', 'Literata', 'normal', 500],
    ['Literata-Italic.ttf', 'Literata', 'italic', 400],
    ['HankenGrotesk-Medium.ttf', 'Hanken Grotesk', 'normal', 500],
    ['HankenGrotesk-SemiBold.ttf', 'Hanken Grotesk', 'normal', 600],
  ];
  try {
    fontCache = await Promise.all(
      files.map(async ([file, name, style, weight]) => {
        const b = await readFile(join(dir, file));
        return { name, style, weight, data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer };
      })
    );
    return fontCache;
  } catch {
    return null;
  }
}

const SERIF = 'Literata, Georgia, serif';
const SANS = '"Hanken Grotesk", sans-serif';

// The reader's dark page: candlelight brown, warm ink, gold.
const BG = '#1a1714';
const GLOW = '#2e261c';
const INK = '#f1e9dc';
const INK_2 = '#b3a692';
const GOLD = '#c9a96e';
const GOLD_SOFT = '#d2b47c';
const RULE = 'rgba(201, 169, 110, 0.28)';
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com').replace(/^https?:\/\//, '').replace(/\/$/, '');

/** Titles arrive in capitals from the Facebook posts; caps need a little air. */
const tracking = (t: string) => (t === t.toUpperCase() ? '0.015em' : '-0.015em');

function truncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ') > max * 0.6 ? cut.lastIndexOf(' ') : cut.length).replace(/[,;:.\s]+$/, '') + '…';
}

/** Drops verse numbers ("16 For God…") so an excerpt reads as one passage. */
function verseExcerpt(text: string): string {
  return text
    .split('\n')
    .map(l => l.trim().replace(/^\d+\s+/, ''))
    .filter(Boolean)
    .join(' ');
}

function Mark({ size, color = GOLD, opacity = 1 }: { size: number; color?: string; opacity?: number }) {
  const m = size < 28 ? MARK_SMALL : MARK_FULL;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" style={{ opacity }}>
      <path d={m.stem} stroke={color} strokeWidth={m.stemWidth} />
      <circle cx={m.ring.cx} cy={m.ring.cy} r={m.ring.r} stroke={color} strokeWidth={m.ring.width} />
      {size >= 28 && <path d={MARK_FULL.ends} stroke={color} strokeWidth={MARK_FULL.endsWidth} strokeLinecap="round" />}
    </svg>
  );
}

function Masthead({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const lg = size === 'lg';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: lg ? 18 : 14 }}>
      <Mark size={lg ? 58 : 46} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontFamily: SANS, fontWeight: 600, fontSize: lg ? 22 : 18, letterSpacing: '0.16em', color: INK }}>LIVING WORD NRA</span>
        <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: lg ? 17 : 14, letterSpacing: '0.22em', color: GOLD_SOFT }}>DAILY DEVOTIONAL</span>
      </div>
    </div>
  );
}

const page = (padding: string) => ({
  width: '100%',
  height: '100%',
  display: 'flex',
  flexDirection: 'column' as const,
  position: 'relative' as const,
  backgroundColor: BG,
  backgroundImage: `radial-gradient(circle at 18% 0%, ${GLOW} 0%, ${BG} 58%)`,
  padding,
  overflow: 'hidden' as const,
});

/** A large, faint mark bleeding off the right edge: the card's one ornament. */
function Watermark({ size, right, top }: { size: number; right: number; top: number }) {
  return (
    <div style={{ position: 'absolute', right, top, display: 'flex' }}>
      <Mark size={size} opacity={0.06} />
    </div>
  );
}

// ── 1200×630 link preview ───────────────────────────────────────────────────
function LinkCard({ title, scripture, date, excerpt }: { title: string; scripture: string; date: string; excerpt: string }) {
  const t = truncate(title, 90);
  const titleSize = t.length > 60 ? 54 : t.length > 34 ? 64 : 76;
  return (
    <div style={page('64px 84px 56px')}>
      <Watermark size={620} right={-150} top={-20} />
      <Masthead />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', maxWidth: 900, gap: 22 }}>
        {date && <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 20, letterSpacing: '0.08em', color: INK_2 }}>{date}</span>}
        <span style={{ fontFamily: SERIF, fontWeight: 500, fontSize: titleSize, lineHeight: 1.08, letterSpacing: tracking(t), color: INK, textWrap: 'balance' }}>{t}</span>
        {scripture && <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 32, color: GOLD_SOFT }}>{truncate(scripture, 60)}</span>}
        {excerpt && (
          <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 23, lineHeight: 1.5, color: INK_2, maxWidth: 820, marginTop: 4 }}>
            “{truncate(excerpt, t.length > 60 ? 90 : 150)}”
          </span>
        )}
      </div>
      <Footer />
    </div>
  );
}

function Footer({ big = false }: { big?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <div style={{ display: 'flex', width: 56, height: 2, backgroundColor: GOLD }} />
      <span style={{ display: 'flex', fontFamily: SANS, fontWeight: 500, fontSize: big ? 24 : 19, letterSpacing: '0.04em', color: INK_2 }}>
        Read or listen at <span style={{ color: INK, marginLeft: 6 }}>{SITE}</span>
      </span>
    </div>
  );
}

// ── 1080×1350 picture of a devotional ───────────────────────────────────────
function DevotionalPicture({ title, scripture, date, excerpt }: { title: string; scripture: string; date: string; excerpt: string }) {
  const t = truncate(title, 110);
  const passage = truncate(excerpt, 300);
  return (
    <div style={page('84px 88px 80px')}>
      <Watermark size={760} right={-260} top={-60} />
      <Masthead size="lg" />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', gap: 30 }}>
        {date && <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 26, letterSpacing: '0.08em', color: INK_2 }}>{date}</span>}
        <span style={{ fontFamily: SERIF, fontWeight: 500, fontSize: t.length > 60 ? 72 : 88, lineHeight: 1.06, letterSpacing: tracking(t), color: INK, textWrap: 'balance' }}>{t}</span>
        {scripture && <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 40, color: GOLD_SOFT }}>{truncate(scripture, 60)}</span>}
        {passage && (
          <div style={{ display: 'flex', borderLeft: `3px solid ${RULE}`, paddingLeft: 30, marginTop: 14 }}>
            <span style={{ fontFamily: SERIF, fontSize: passage.length > 200 ? 31 : 36, lineHeight: 1.55, color: INK }}>{passage}</span>
          </div>
        )}
      </div>
      <Footer big />
    </div>
  );
}

// ── 1080×1350 (or 1080×1080) picture of a selected passage ──────────────────
function QuotePicture({ text, reference, title, date, scripture, square }: { text: string; reference: string; title: string; date: string; scripture: boolean; square: boolean }) {
  const quote = truncate(text, square ? 380 : 520);
  const len = quote.length;
  const size = len < 90 ? 66 : len < 160 ? 56 : len < 260 ? 47 : len < 380 ? 40 : 35;
  return (
    <div style={page(square ? '72px 84px 64px' : '84px 88px 80px')}>
      <Watermark size={square ? 640 : 760} right={square ? -220 : -260} top={-60} />
      <Masthead size="lg" />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', gap: 34 }}>
        <span style={{ fontFamily: SERIF, fontSize: 150, lineHeight: 0.6, height: 60, color: GOLD }}>“</span>
        <span style={{ fontFamily: SERIF, fontStyle: scripture ? 'normal' : 'italic', fontSize: size, lineHeight: 1.42, letterSpacing: '-0.005em', color: INK }}>{quote}</span>
        {(reference || title) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {reference && <span style={{ fontFamily: SANS, fontWeight: 600, fontSize: 26, letterSpacing: '0.14em', color: GOLD_SOFT }}>{truncate(reference, 50).toUpperCase()}</span>}
            {title && (
              <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 28, color: INK_2 }}>
                {truncate(title, 70)}{date ? ` · ${date}` : ''}
              </span>
            )}
          </div>
        )}
      </div>
      <Footer big />
    </div>
  );
}

// ── Data ────────────────────────────────────────────────────────────────────
type Card = { title: string; scripture: string; date: string; excerpt: string };

/** A published devotional by id, with its passage text. Scheduled ones stay hidden. */
async function lookup(id: string): Promise<Card | null> {
  try {
    const { prisma } = await import('@/lib/db');
    const d = await prisma.devotional.findFirst({
      where: { id, OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }] },
      select: { title: true, scripture: true, createdTime: true, verses: true, scriptureVerses: { select: { translation: true, reference: true, verseText: true } } },
    });
    if (!d) return null;
    const order = ['ESV', 'NIV', 'NLT'];
    const v = [...d.scriptureVerses].filter(x => x.verseText?.trim()).sort((a, b) => order.indexOf(a.translation) - order.indexOf(b.translation))[0];
    return {
      title: d.title,
      scripture: v?.reference || d.scripture,
      date: formatLongDate(d.createdTime),
      excerpt: verseExcerpt(v?.verseText || asStringList(d.verses).join('\n')),
    };
  } catch {
    return null;
  }
}

const HOME: Card = { title: 'A word for every morning', scripture: 'Scripture, reflection and prayer', date: '', excerpt: '' };

export async function GET(request: NextRequest) {
  try {
    const q = new URL(request.url).searchParams;
    const mode = q.get('mode') || 'link';
    const id = q.get('id');

    const fromDb = id ? await lookup(id) : null;
    // Older links carried the details in the URL; they still work.
    const card: Card = fromDb ?? (q.get('title') && q.get('title') !== 'LWNRA Devotionals'
      ? { title: q.get('title')!, scripture: q.get('scripture') || '', date: q.get('date') || '', excerpt: q.get('excerpt') || '' }
      : HOME);

    const fonts = (await loadFonts()) ?? undefined;
    const headers = {
      // Social sites fetch these repeatedly; the CDN keeps them for a week.
      'Cache-Control': 'public, max-age=3600, s-maxage=604800, stale-while-revalidate=86400',
    };

    if (mode === 'verse' || mode === 'quote') {
      const square = q.get('format') === 'square';
      const section = q.get('section') || (q.get('citationStyle') === 'title' ? 'EXPOSITION' : 'SCRIPTURE');
      const scripture = section === 'SCRIPTURE';
      const reference = q.get('reference') || (scripture ? card.scripture : '');
      return new ImageResponse(
        <QuotePicture text={q.get('text') || q.get('verse') || card.excerpt} reference={reference} title={card === HOME ? '' : card.title} date={card.date} scripture={scripture} square={square} />,
        { width: 1080, height: square ? 1080 : 1350, fonts, headers }
      );
    }

    if (mode === 'card') {
      return new ImageResponse(<DevotionalPicture {...card} />, { width: 1080, height: 1350, fonts, headers });
    }

    return new ImageResponse(<LinkCard {...card} />, { width: 1200, height: 630, fonts, headers });
  } catch {
    return new Response('Failed to generate the image', { status: 500 });
  }
}
