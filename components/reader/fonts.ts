import { Hanken_Grotesk, Literata } from 'next/font/google';

// Literata for the devotional's words, Hanken Grotesk for everything around
// them. Applied on the reader's root so other routes don't load them.
const readerSans = Hanken_Grotesk({
  variable: '--font-reader-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
});

const readerSerif = Literata({
  variable: '--font-reader-serif',
  subsets: ['latin'],
  weight: ['400', '500'],
  style: ['normal', 'italic'],
  display: 'swap',
});

export const readerFontVars = `${readerSans.variable} ${readerSerif.variable}`;
