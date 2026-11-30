"use client";

import { MARK_FULL } from '@/components/BrandMark';

/**
 * The 1080×1350 "Share this passage" picture, drawn in the reader's browser.
 * Each selected passage makes a different picture, so drawing these on the
 * server (app/api/og) was never cached and cost CPU on every share. The design
 * follows QuotePicture in app/api/og/route.tsx; keep the two in step.
 */

const W = 1080;
const H = 1350;
const PAD = { top: 84, right: 88, bottom: 80, left: 88 };

const BG = '#1a1714';
const GLOW = '#2e261c';
const INK = '#f1e9dc';
const INK_2 = '#b3a692';
const GOLD = '#c9a96e';
const GOLD_SOFT = '#d2b47c';

const SERIF = 'Literata, Georgia, serif';
const SANS = '"Hanken Grotesk", sans-serif';
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com').replace(/^https?:\/\//, '').replace(/\/$/, '');

export interface QuoteCard {
  text: string;
  /** "JOHN 3:16" line. Empty for passages from the reflection or prayer. */
  reference: string;
  title: string;
  date: string;
  /** Scripture is set upright; everything else in italics. */
  scripture: boolean;
}

function truncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ') > max * 0.6 ? cut.lastIndexOf(' ') : cut.length).replace(/[,;:.\s]+$/, '') + '…';
}

// ── Fonts ───────────────────────────────────────────────────────────────────
// The same static faces the server cards use (public/fonts), loaded once.
const FACES: [string, string, FontFaceDescriptors][] = [
  ['Literata', 'Literata-Regular.ttf', { weight: '400', style: 'normal' }],
  ['Literata', 'Literata-Italic.ttf', { weight: '400', style: 'italic' }],
  ['Hanken Grotesk', 'HankenGrotesk-Medium.ttf', { weight: '500', style: 'normal' }],
  ['Hanken Grotesk', 'HankenGrotesk-SemiBold.ttf', { weight: '600', style: 'normal' }],
];
let fontsReady: Promise<void> | null = null;

function loadFonts(): Promise<void> {
  fontsReady ??= Promise.all(
    FACES.map(async ([family, file, desc]) => {
      try {
        const face = new FontFace(family, `url(/fonts/${file})`, desc);
        document.fonts.add(await face.load());
      } catch {
        // Falls back to Georgia / the system sans.
      }
    }),
  ).then(() => undefined);
  return fontsReady;
}

// ── Drawing helpers ─────────────────────────────────────────────────────────

/** Text with CSS-style letter spacing (em), drawn left to right from x. Returns the end x. */
function tracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, em: number, size: number): number {
  const gap = em * size;
  for (const ch of text) {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + gap;
  }
  return x - gap;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function mark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, opacity: number) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, y);
  ctx.scale(size / 64, size / 64);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = MARK_FULL.stemWidth;
  ctx.stroke(new Path2D(MARK_FULL.stem));
  ctx.lineWidth = MARK_FULL.ring.width;
  ctx.beginPath();
  ctx.arc(MARK_FULL.ring.cx, MARK_FULL.ring.cy, MARK_FULL.ring.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = MARK_FULL.endsWidth;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(MARK_FULL.ends));
  ctx.restore();
}

// ── The card ────────────────────────────────────────────────────────────────

export async function drawQuoteCard(card: QuoteCard): Promise<Blob> {
  await loadFonts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.textBaseline = 'alphabetic';

  // Background: candlelight glow from the top left, as `radial-gradient(circle at 18% 0%, GLOW 0%, BG 58%)`.
  const cx = W * 0.18;
  const radius = Math.hypot(W - cx, H); // CSS "farthest-corner"
  const g = ctx.createRadialGradient(cx, 0, 0, cx, 0, radius);
  g.addColorStop(0, GLOW);
  g.addColorStop(0.58, BG);
  g.addColorStop(1, BG);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Watermark bleeding off the right edge.
  mark(ctx, W + 260 - 760, -60, 760, 0.06);

  // Masthead.
  mark(ctx, PAD.left, PAD.top, 58, 1);
  const mx = PAD.left + 58 + 18;
  ctx.fillStyle = INK;
  ctx.font = `600 22px ${SANS}`;
  tracked(ctx, 'LIVING WORD NRA', mx, PAD.top + 26, 0.16, 22);
  ctx.fillStyle = GOLD_SOFT;
  ctx.font = `500 17px ${SANS}`;
  tracked(ctx, 'DAILY DEVOTIONAL', mx, PAD.top + 50, 0.22, 17);
  const mastheadBottom = PAD.top + 58;

  // Footer.
  const footerH = 32;
  const footerY = H - PAD.bottom - footerH / 2;
  ctx.fillStyle = GOLD;
  ctx.fillRect(PAD.left, footerY - 1, 56, 2);
  ctx.font = `500 24px ${SANS}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK_2;
  const fx = tracked(ctx, 'Read or listen at ', PAD.left + 56 + 18, footerY, 0.04, 24);
  ctx.fillStyle = INK;
  tracked(ctx, SITE, fx + 6, footerY, 0.04, 24);
  ctx.textBaseline = 'alphabetic';
  const footerTop = H - PAD.bottom - footerH;

  // The passage, centered between masthead and footer.
  const quote = truncate(card.text, 520);
  const len = quote.length;
  const size = len < 90 ? 66 : len < 160 ? 56 : len < 260 ? 47 : len < 380 ? 40 : 35;
  const lineH = size * 1.42;
  const quoteFont = `${card.scripture ? 'normal' : 'italic'} 400 ${size}px ${SERIF}`;
  ctx.font = quoteFont;
  const lines = wrap(ctx, quote, W - PAD.left - PAD.right);

  const gap = 34;
  const openH = 60;
  const reference = card.reference ? truncate(card.reference, 50).toUpperCase() : '';
  const title = card.title ? `${truncate(card.title, 70)}${card.date ? ` · ${card.date}` : ''}` : '';
  ctx.font = `italic 400 28px ${SERIF}`;
  const titleLines = title ? wrap(ctx, title, W - PAD.left - PAD.right) : [];
  const citeH = (reference ? 34 : 0) + (reference && title ? 10 : 0) + titleLines.length * 36;
  const blockH = openH + gap + lines.length * lineH + (citeH ? gap + citeH : 0);
  let y = mastheadBottom + (footerTop - mastheadBottom - blockH) / 2;

  ctx.fillStyle = GOLD;
  ctx.font = `400 150px ${SERIF}`;
  ctx.fillText('“', PAD.left - 4, y + 96);
  y += openH + gap;

  ctx.fillStyle = INK;
  ctx.font = quoteFont;
  for (const line of lines) {
    ctx.fillText(line, PAD.left, y + size * 1.06);
    y += lineH;
  }

  if (citeH) {
    y += gap;
    if (reference) {
      ctx.fillStyle = GOLD_SOFT;
      ctx.font = `600 26px ${SANS}`;
      tracked(ctx, reference, PAD.left, y + 26, 0.14, 26);
      y += 34 + (title ? 10 : 0);
    }
    ctx.fillStyle = INK_2;
    ctx.font = `italic 400 28px ${SERIF}`;
    for (const line of titleLines) {
      ctx.fillText(line, PAD.left, y + 28);
      y += 36;
    }
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not make the picture'))), 'image/png'),
  );
}
