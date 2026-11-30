import type { Metadata } from 'next';
import { ogImagePath } from '@/lib/og';
import { devotionalPath } from '@/lib/links';
import type { SerializedDevotional } from '@/lib/queries';

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com';

/** The site's own head: the homepage, or any page without a devotional. */
export function homeMetadata(): Metadata {
  const url = siteUrl();
  const title = 'LWNRA Devotionals';
  const desc = 'Daily reflection and devotionals from Living Word NRA';
  const ogImageUrl = ogImagePath();
  return {
    title,
    description: desc,
    category: 'Devotional',
    creator: 'Living Word NRA',
    publisher: 'Living Word NRA',
    alternates: { canonical: url },
    openGraph: {
      title,
      description: desc,
      url,
      type: 'website',
      siteName: 'LWNRA Devotionals',
      locale: 'en_PH',
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: 'LWNRA Devotionals Main Page' }],
    },
    twitter: { card: 'summary_large_image', title, description: desc, images: [ogImageUrl] },
  };
}

/** The head of one devotional's page, for search and link previews. */
export function devotionalMetadata(d: SerializedDevotional): Metadata {
  const url = `${siteUrl()}${devotionalPath(d.id)}`;
  const title = `${d.title} - LWNRA Devotionals`;
  const desc = d.content ? `${d.content.substring(0, 150)}...` : 'Daily reflection and devotionals from Living Word NRA';
  const ogImageUrl = ogImagePath(d.id);
  return {
    title: { absolute: title },
    description: desc,
    category: 'Devotional',
    creator: 'Living Word NRA',
    publisher: 'Living Word NRA',
    alternates: { canonical: url },
    openGraph: {
      title,
      description: desc,
      url,
      type: 'article',
      siteName: 'LWNRA Devotionals',
      locale: 'en_PH',
      publishedTime: new Date(d.createdTime).toISOString(),
      authors: ['Living Word NRA'],
      tags: ['Devotional', 'Christian', 'Daily Word', 'Living Word NRA'],
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: d.title }],
    },
    twitter: { card: 'summary_large_image', title, description: desc, images: [ogImageUrl] },
  };
}
