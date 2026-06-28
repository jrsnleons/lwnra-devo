import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const runtime = 'nodejs';

// ── Font loading ────────────────────────────────────────────────────────────
// Satori (next/og) cannot use next/font — it needs raw font files. We read the
// vendored EB Garamond TTFs straight from disk (they ship in the deployment
// bundle) once per cold start. Reading from disk avoids the self-HTTP-fetch
// pattern, which can hang a serverless function on cold start. If a read fails
// we fall back to the system serif so the image never breaks — and never hangs.
type LoadedFonts = { regular: ArrayBuffer; italic: ArrayBuffer };
let fontCache: LoadedFonts | null = null;

async function loadFonts(): Promise<LoadedFonts | null> {
  if (fontCache) return fontCache;
  try {
    const dir = join(process.cwd(), 'public', 'fonts');
    const [regular, italic] = await Promise.all([
      readFile(join(dir, 'EBGaramond-Regular.ttf')),
      readFile(join(dir, 'EBGaramond-Italic.ttf')),
    ]);
    // Slice to a clean ArrayBuffer (Buffer may be a view into a larger pool).
    fontCache = {
      regular: regular.buffer.slice(regular.byteOffset, regular.byteOffset + regular.byteLength),
      italic: italic.buffer.slice(italic.byteOffset, italic.byteOffset + italic.byteLength),
    };
    return fontCache;
  } catch {
    return null;
  }
}

// Serif stack: custom font first, then system fallbacks for resilience.
const SERIF = '"EB Garamond", Georgia, serif';

// Brand palette
const BG_DARK = '#0c0b09';
const BG_GRADIENT_TOP = '#17140f';
const DEFAULT_TEXT = '#f0e8d8';
const DEFAULT_ACCENT = '#c9a96e';

function formatColor(colorStr: string | null, defaultColor: string): string {
  if (!colorStr) return defaultColor;
  const clean = colorStr.trim();
  if (clean.startsWith('#')) return clean;
  if (/^[0-9A-Fa-f]{3,8}$/.test(clean)) {
    return `#${clean}`;
  }
  return clean;
}

function hexToRgba(hex: string, alpha: number): string {
  if (!hex.startsWith('#')) return hex;
  let c = hex.substring(1);
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Scale the quote font size down as the passage grows so it always fits the card.
function quoteFontSize(text: string): number {
  const len = text.length;
  if (len < 80) return 56;
  if (len < 140) return 48;
  if (len < 220) return 40;
  if (len < 320) return 34;
  if (len < 450) return 28;
  return 24;
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).trimEnd() + '…';
}

// Decorative cross mark used across both card formats.
function CrossMark({ accent, size = 40 }: { accent: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M12 2v20M7 8h10"
        stroke={accent}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ── Square quote/verse card (1080×1080) — for sharing a highlight or verse ──────
function VerseCard({
  text,
  reference,
  attribution,
  textColor,
  accentColor,
  citationStyle = 'caps',
}: {
  text: string;
  reference: string;
  attribution: string;
  textColor: string;
  accentColor: string;
  citationStyle?: 'caps' | 'title';
}) {
  const quote = truncate(text, 520);
  const fontSize = quoteFontSize(quote);

  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: BG_DARK,
        backgroundImage: `radial-gradient(circle at 50% 0%, ${BG_GRADIENT_TOP}, ${BG_DARK} 70%)`,
        padding: '72px 80px',
        boxSizing: 'border-box',
        position: 'relative',
      }}
    >
      {/* Inner frame */}
      <div
        style={{
          position: 'absolute',
          top: '36px',
          left: '36px',
          right: '36px',
          bottom: '36px',
          border: `1px solid ${hexToRgba(accentColor, 0.18)}`,
          borderRadius: '6px',
          pointerEvents: 'none',
        }}
      />

      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
        <CrossMark accent={accentColor} size={46} />
        <span
          style={{
            fontFamily: 'sans-serif',
            fontSize: '15px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.42em',
            color: accentColor,
          }}
        >
          LWNRA Devotionals
        </span>
      </div>

      {/* Quote body */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 1,
          padding: '40px 0',
        }}
      >
        <span
          style={{
            fontFamily: SERIF,
            fontSize: '120px',
            lineHeight: '0.5',
            color: hexToRgba(accentColor, 0.5),
            marginBottom: '8px',
          }}
        >
          “
        </span>
        <div style={{ display: 'flex', justifyContent: 'center', textAlign: 'center', maxWidth: '880px' }}>
          <p
            style={{
              fontFamily: SERIF,
              fontSize: `${fontSize}px`,
              fontStyle: 'italic',
              fontWeight: 'normal',
              color: textColor,
              lineHeight: '1.45',
              margin: 0,
            }}
          >
            {quote}
          </p>
        </div>
        {reference && (
          <span
            style={
              citationStyle === 'title'
                ? {
                    // Exposition highlight → show the devotional title in italic serif.
                    fontFamily: SERIF,
                    fontSize: '26px',
                    fontStyle: 'italic',
                    fontWeight: 'normal',
                    letterSpacing: '0.01em',
                    color: accentColor,
                    marginTop: '36px',
                    textAlign: 'center',
                    maxWidth: '760px',
                  }
                : {
                    // Verse highlight → scripture reference in gold uppercase caps.
                    fontFamily: 'sans-serif',
                    fontSize: '24px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.14em',
                    color: accentColor,
                    marginTop: '36px',
                  }
            }
          >
            {citationStyle === 'title' ? truncate(reference, 90) : reference}
          </span>
        )}
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
        <div style={{ display: 'flex', width: '60px', height: '1px', backgroundColor: hexToRgba(accentColor, 0.3) }} />
        <span
          style={{
            fontFamily: 'sans-serif',
            fontSize: '14px',
            textTransform: 'uppercase',
            letterSpacing: '0.22em',
            color: hexToRgba(textColor, 0.5),
            textAlign: 'center',
          }}
        >
          {truncate(attribution || 'Living Word NRA · Daily Word', 60)}
        </span>
      </div>
    </div>
  );
}

// ── Landscape devotional card (1200×630) — link share preview ───────────────────
function DevotionalCard({
  title,
  scripture,
  date,
  textColor,
  accentColor,
}: {
  title: string;
  scripture: string;
  date: string;
  textColor: string;
  accentColor: string;
}) {
  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: BG_DARK,
        backgroundImage: `radial-gradient(circle at 50% -10%, ${BG_GRADIENT_TOP}, ${BG_DARK} 65%)`,
        border: '22px solid #100e0a',
        padding: '56px 88px',
        boxSizing: 'border-box',
        position: 'relative',
      }}
    >
      {/* Gold inner frame */}
      <div
        style={{
          position: 'absolute',
          top: '18px',
          left: '18px',
          right: '18px',
          bottom: '18px',
          border: `1px solid ${hexToRgba(accentColor, 0.18)}`,
          borderRadius: '4px',
          pointerEvents: 'none',
        }}
      />

      {/* Header */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '34px' }}>
        <div style={{ display: 'flex', marginBottom: '14px' }}>
          <CrossMark accent={accentColor} size={42} />
        </div>
        <span
          style={{
            fontFamily: 'sans-serif',
            fontSize: '13px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.44em',
            color: accentColor,
          }}
        >
          LWNRA Devotionals
        </span>
      </div>

      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'center', textAlign: 'center', maxWidth: '940px' }}>
        <h1
          style={{
            fontFamily: SERIF,
            fontSize: title.length > 60 ? '44px' : '54px',
            fontWeight: 'normal',
            fontStyle: 'italic',
            color: textColor,
            lineHeight: '1.18',
            margin: 0,
          }}
        >
          {truncate(title, 120)}
        </h1>
      </div>

      {/* Scripture citation */}
      {scripture && (
        <div style={{ display: 'flex', justifyContent: 'center', textAlign: 'center', marginTop: '22px' }}>
          <span
            style={{
              fontFamily: 'sans-serif',
              fontSize: '20px',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              color: accentColor,
              opacity: 0.92,
            }}
          >
            {truncate(scripture, 80)}
          </span>
        </div>
      )}

      {/* Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
          position: 'absolute',
          bottom: '46px',
          left: 0,
          padding: '0 70px',
          boxSizing: 'border-box',
        }}
      >
        <span
          style={{
            fontFamily: 'sans-serif',
            fontSize: '11px',
            textTransform: 'uppercase',
            letterSpacing: '0.2em',
            color: hexToRgba(textColor, 0.45),
          }}
        >
          Living Word NRA · Daily Word
        </span>
        {date && (
          <span
            style={{
              fontFamily: 'sans-serif',
              fontSize: '11px',
              textTransform: 'uppercase',
              letterSpacing: '0.15em',
              color: hexToRgba(textColor, 0.6),
            }}
          >
            {date}
          </span>
        )}
      </div>
    </div>
  );
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const mode = searchParams.get('mode') || 'default';
    const textColor = formatColor(searchParams.get('textColor') || searchParams.get('color'), DEFAULT_TEXT);
    const accentColor = formatColor(searchParams.get('accentColor') || searchParams.get('accent'), DEFAULT_ACCENT);

    // Load EB Garamond; if it fails the cards fall back to the system serif.
    const loaded = await loadFonts();
    const fonts = loaded
      ? [
          { name: 'EB Garamond', data: loaded.regular, style: 'normal' as const, weight: 400 as const },
          { name: 'EB Garamond', data: loaded.italic, style: 'italic' as const, weight: 400 as const },
        ]
      : undefined;

    // Verse / highlight quote card — square format for social sharing.
    if (mode === 'verse' || mode === 'quote') {
      const text = searchParams.get('text') || searchParams.get('verse') || '';
      const reference = searchParams.get('reference') || searchParams.get('scripture') || '';
      const attribution = searchParams.get('attribution') || '';
      // 'title' renders the citation as an italic-serif devotional title
      // (exposition highlights); 'caps' renders gold uppercase scripture refs.
      const citationStyle = searchParams.get('citationStyle') === 'title' ? 'title' : 'caps';

      return new ImageResponse(
        (
          <VerseCard
            text={text}
            reference={reference}
            attribution={attribution}
            textColor={textColor}
            accentColor={accentColor}
            citationStyle={citationStyle}
          />
        ),
        { width: 1080, height: 1080, ...(fonts ? { fonts } : {}) }
      );
    }

    // Default: landscape devotional link-share card.
    const title = searchParams.get('title') || 'Daily Devotional';
    const scripture = searchParams.get('scripture') || '';
    const date = searchParams.get('date') || '';

    return new ImageResponse(
      (
        <DevotionalCard
          title={title}
          scripture={scripture}
          date={date}
          textColor={textColor}
          accentColor={accentColor}
        />
      ),
      { width: 1200, height: 630, ...(fonts ? { fonts } : {}) }
    );
  } catch {
    return new Response(`Failed to generate the image`, { status: 500 });
  }
}
