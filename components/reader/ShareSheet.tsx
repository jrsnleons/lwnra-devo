"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, ImageDown, Link2, Mail, Share2, X } from 'lucide-react';
import { shareImagePath } from '@/lib/og';
import { devotionalPath } from '@/lib/links';
import SheetHandle from './SheetHandle';
import { drawQuoteCard } from '@/lib/reader/quoteCard';
import { formatLongDate } from '@/lib/format/date';

export interface ShareTarget {
  id: string;
  title: string;
  scripture: string;
  /** The devotional's date, printed on a passage picture. */
  createdTime?: string;
  /** Set when sharing a passage someone selected rather than the whole devotional. */
  quote?: { text: string; reference?: string; section?: string };
}

/** "#:~:text=" so the link opens scrolled to, and highlighting, the shared words. */
function textFragment(text: string): string {
  const enc = (s: string) => encodeURIComponent(s).replace(/-/g, '%2D').replace(/,/g, '%2C');
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  if (words.length <= 10) return `#:~:text=${enc(words.join(' '))}`;
  return `#:~:text=${enc(words.slice(0, 5).join(' '))},${enc(words.slice(-5).join(' '))}`;
}

function shareCopy(t: ShareTarget, origin: string) {
  const base = `${origin}${devotionalPath(t.id)}`;
  if (t.quote) {
    const cite = t.quote.reference || t.title;
    return {
      url: base + textFragment(t.quote.text),
      text: `“${t.quote.text}”\n— ${cite}`,
      subject: `${cite} · Living Word NRA`,
    };
  }
  return {
    url: base,
    text: `${t.title}${t.scripture ? ` (${t.scripture})` : ''}. Today’s devotional from Living Word NRA.`,
    subject: `${t.title} · Living Word NRA`,
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'devotional';

// Small monochrome marks for the apps people share to most here.
const glyph = { width: 22, height: 22, viewBox: '0 0 24 24', 'aria-hidden': true } as const;
const FacebookGlyph = () => (
  <svg {...glyph} fill="currentColor"><path d="M13.5 21v-7.5H16l.4-3H13.5V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" /></svg>
);
const MessengerGlyph = () => (
  <svg {...glyph} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M12 3.5c-4.8 0-8.5 3.5-8.5 8 0 2.4 1.1 4.6 2.9 6.1v2.9l2.7-1.5c.9.3 1.9.4 2.9.4 4.8 0 8.5-3.5 8.5-7.9S16.8 3.5 12 3.5z" /><path d="M7.5 13.5l3-3.2 2.3 2 3.7-3.8-3 3.2-2.3-2" strokeLinecap="round" /></svg>
);
const WhatsAppGlyph = () => (
  <svg {...glyph} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.9L3.5 20.5l4.2-1.1A8.5 8.5 0 1 0 12 3.5z" /><path d="M9.2 8.3c.3-.3.7-.3.9 0l.9 1.6c.1.3 0 .6-.2.8l-.5.5c.5 1.2 1.4 2.1 2.6 2.6l.5-.5c.2-.2.5-.3.8-.2l1.6.9c.3.2.3.6 0 .9-.6.7-1.5 1-2.4.7-2.2-.7-3.9-2.4-4.6-4.6-.3-.9 0-1.8.7-2.4z" fill="currentColor" stroke="none" /></svg>
);
const XGlyph = () => (
  <svg {...glyph} fill="currentColor"><path d="M17.3 3.5h2.9l-6.3 7.2 7.4 9.8h-5.8l-4.5-5.9-5.2 5.9H2.9l6.7-7.7-7.1-9.3h5.9l4.1 5.4 4.8-5.4zm-1 15.3h1.6L7.8 5.1H6.1l10.2 13.7z" /></svg>
);

/**
 * Everything someone might do to pass a devotional on: send the link to an
 * app, copy it, or share a picture of it. A selected passage gets a quote
 * card and a link that opens at those words.
 */
export default function ShareSheet({ target, onClose }: { target: ShareTarget | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [touch, setTouch] = useState(false);
  const [origin, setOrigin] = useState('');

  // The whole-devotional picture is the same for everyone, so the server draws it
  // once and the CDN keeps it. A selected passage is different every time, so the
  // browser draws that one (lib/reader/quoteCard.ts).
  const serverImage = target && !target.quote ? shareImagePath({ id: target.id, title: target.title, scripture: target.scripture }) : '';
  const [preview, setPreview] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
    setCanNative(typeof navigator.share === 'function');
    setTouch(window.matchMedia('(pointer: coarse)').matches);
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (target && !d.open) {
      d.showModal();
      panel.current?.focus();
    } else if (!target && d.open) {
      d.close();
    }
  }, [target]);

  // Fetch the picture as soon as the sheet opens: phones only let a page open
  // the share menu straight from a tap, so the file has to be ready by then.
  useEffect(() => {
    setFile(null);
    setPreview('');
    setImageFailed(false);
    setCopied(false);
    if (!target) return;
    let cancelled = false;
    let objectUrl = '';
    const quote = target.quote;
    const picture: Promise<Blob> = quote
      ? drawQuoteCard({
          text: quote.text,
          scripture: (quote.section || 'SCRIPTURE') === 'SCRIPTURE',
          reference: quote.reference || ((quote.section || 'SCRIPTURE') === 'SCRIPTURE' ? target.scripture : ''),
          title: target.title,
          date: target.createdTime ? formatLongDate(target.createdTime) : '',
        })
      : fetch(serverImage).then(r => (r.ok ? r.blob() : Promise.reject()));
    picture
      .then(blob => {
        if (cancelled) return;
        const f = new File([blob], `lwnra-${slug(target.title)}.png`, { type: 'image/png' });
        objectUrl = URL.createObjectURL(blob);
        setPreview(objectUrl);
        setFile(f);
        setCanShareFiles(!!navigator.canShare?.({ files: [f] }));
      })
      .catch(() => !cancelled && setImageFailed(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [target, serverImage]);

  if (!target) return <dialog ref={dialog} className="hidden" />;

  const copy = shareCopy(target, origin);
  const enc = encodeURIComponent;

  const close = () => dialog.current?.close();

  const nativeShare = async () => {
    try {
      await navigator.share({ title: copy.subject, text: copy.text, url: copy.url });
      close();
    } catch {
      // Cancelled.
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(copy.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt('Copy this link', copy.url);
    }
  };

  const download = (f: File) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  const shareImage = async () => {
    if (!file) return;
    if (canShareFiles) {
      try {
        await navigator.share({ files: [file], text: `${copy.text}\n${copy.url}` });
        close();
      } catch {
        // Cancelled.
      }
      return;
    }
    download(file);
  };

  const apps = [
    { label: 'Facebook', icon: <FacebookGlyph />, href: `https://www.facebook.com/sharer/sharer.php?u=${enc(copy.url)}` },
    ...(touch ? [{ label: 'Messenger', icon: <MessengerGlyph />, href: `fb-messenger://share/?link=${enc(copy.url)}` }] : []),
    { label: 'WhatsApp', icon: <WhatsAppGlyph />, href: `https://wa.me/?text=${enc(`${copy.text}\n${copy.url}`)}` },
    { label: 'X', icon: <XGlyph />, href: `https://x.com/intent/post?text=${enc(copy.text)}&url=${enc(copy.url)}` },
    { label: 'Email', icon: <Mail size={21} aria-hidden="true" />, href: `mailto:?subject=${enc(copy.subject)}&body=${enc(`${copy.text}\n\n${copy.url}`)}` },
  ];

  const round = 'flex h-14 w-14 items-center justify-center rounded-full border border-r-line bg-r-bg text-r-ink transition-colors group-hover:border-r-line-2 group-hover:bg-r-wash';
  const portrait = !!target.quote;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="share-title"
      onClose={onClose}
      onClick={e => {
        if (e.target === dialog.current) close();
      }}
      className="m-auto mb-0 w-full max-w-none rounded-t-2xl border border-r-line bg-r-raised p-0 text-r-ink backdrop:bg-black/40 md:mb-auto md:max-w-[440px] md:rounded-xl"
    >
      <div ref={panel} tabIndex={-1} className="flex max-h-[92dvh] flex-col gap-5 overflow-y-auto px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4 focus:outline-none md:px-6 md:pb-6 md:pt-5">
        <SheetHandle targetRef={dialog} onDismiss={close} className="-mb-3 -mt-2 flex-none" />
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="share-title" className="font-r-serif text-[22px] font-medium leading-tight">
              {portrait ? 'Share this passage' : 'Share this devotional'}
            </h2>
            <p className="mt-1 truncate text-[14px] text-r-ink-2">{target.quote?.reference || target.title}</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="-mr-2 -mt-1 flex h-11 w-11 flex-none items-center justify-center rounded-lg text-r-ink-2 hover:bg-r-wash hover:text-r-ink">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* The picture people will receive. */}
        <figure className="m-0 flex justify-center">
          <div className={`relative overflow-hidden rounded-lg border border-r-line bg-[#1a1714] aspect-[4/5] w-[min(230px,58vw)]`}>
            {!file && !imageFailed && <div className="r-breathe absolute inset-0 bg-[#24201b]" aria-hidden="true" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview && <img
              src={preview}
              alt={portrait ? `A card with the words “${target.quote!.text.slice(0, 80)}”` : `A card for ${target.title}`}
              className={`h-full w-full object-cover transition-opacity duration-300 ${file ? 'opacity-100' : 'opacity-0'}`}
            />}
          </div>
        </figure>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={shareImage}
            disabled={!file}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-r-gold text-[15px] font-semibold text-r-on-gold disabled:opacity-60"
          >
            {canShareFiles ? <ImageDown size={18} aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}
            {imageFailed ? 'Picture unavailable' : !file ? 'Preparing picture…' : canShareFiles ? 'Share picture' : 'Save picture'}
          </button>
          {canNative && (
            <button type="button" onClick={nativeShare} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-r-line-2 text-[15px] font-medium hover:bg-r-wash">
              <Share2 size={18} aria-hidden="true" /> Share link
            </button>
          )}
        </div>

        <ul aria-label="Send the link" className="m-0 grid list-none grid-cols-4 gap-y-3 p-0 sm:grid-cols-5">
          {apps.map(a => (
            <li key={a.label} className="flex justify-center">
              <a href={a.href} target={a.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="group flex w-16 flex-col items-center gap-1.5 text-[12.5px] text-r-ink-2 no-underline">
                <span className={round}>{a.icon}</span>
                {a.label}
              </a>
            </li>
          ))}
          <li className="flex justify-center">
            <button type="button" onClick={copyLink} className="group flex w-16 flex-col items-center gap-1.5 text-[12.5px] text-r-ink-2">
              <span className={`${round} ${copied ? '!border-r-gold text-r-gold-ink' : ''}`}>
                {copied ? <Check size={21} aria-hidden="true" /> : <Link2 size={21} aria-hidden="true" />}
              </span>
              <span aria-live="polite">{copied ? 'Copied' : 'Copy link'}</span>
            </button>
          </li>
          {canShareFiles && file && (
            <li className="flex justify-center">
              <button type="button" onClick={() => download(file)} className="group flex w-16 flex-col items-center gap-1.5 text-[12.5px] text-r-ink-2">
                <span className={round}><Download size={21} aria-hidden="true" /></span>
                Save
              </button>
            </li>
          )}
        </ul>
      </div>
    </dialog>
  );
}
