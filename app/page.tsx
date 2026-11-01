import Reader from '@/components/reader/Reader';
import ReaderShell from '@/components/reader/ReaderShell';
import Maintenance from '@/components/reader/Maintenance';
import PausedBanner from '@/components/reader/PausedBanner';
import { readerGate } from '@/lib/readerGate';
import { getHomePageData } from '@/lib/queries';
import type { Metadata } from 'next';
import { ogImagePath } from '@/lib/og';

interface PageProps {
  searchParams: Promise<{ id?: string }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { id } = await searchParams;
  // A database outage must not break the page's head (and so the whole page).
  const currentDevotional = (await getHomePageData(id).catch(() => null))?.currentDevotional ?? null;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com';

  if (!id || !currentDevotional) {
    // Sharing the website homepage only
    const title = "LWNRA Devotionals";
    const desc = "Daily reflection and devotionals from Living Word NRA";
    
    const ogImageUrl = ogImagePath();

    return {
      title,
      description: desc,
      category: 'Devotional',
      creator: 'Living Word NRA',
      publisher: 'Living Word NRA',
      alternates: {
        canonical: siteUrl,
      },
      openGraph: {
        title,
        description: desc,
        url: siteUrl,
        type: 'website',
        siteName: 'LWNRA Devotionals',
        locale: 'en_PH',
        images: [
          {
            url: ogImageUrl,
            width: 1200,
            height: 630,
            alt: "LWNRA Devotionals Main Page",
          }
        ]
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description: desc,
        images: [ogImageUrl],
      }
    };
  }

  // Sharing a specific devotional by ID
  const title = `${currentDevotional.title} - LWNRA Devotionals`;
  const desc = currentDevotional.content 
    ? `${currentDevotional.content.substring(0, 150)}...` 
    : "Daily reflection and devotionals from Living Word NRA";
  
  const ogImageUrl = ogImagePath(currentDevotional.id);

  return {
    title: { absolute: title },
    description: desc,
    category: 'Devotional',
    creator: 'Living Word NRA',
    publisher: 'Living Word NRA',
    alternates: {
      canonical: `${siteUrl}/?id=${currentDevotional.id}`,
    },
    openGraph: {
      title,
      description: desc,
      url: `${siteUrl}/?id=${currentDevotional.id}`,
      type: 'article',
      siteName: 'LWNRA Devotionals',
      locale: 'en_PH',
      publishedTime: new Date(currentDevotional.createdTime).toISOString(),
      authors: ['Living Word NRA'],
      tags: ['Devotional', 'Christian', 'Daily Word', 'Living Word NRA'],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: currentDevotional.title,
        }
      ]
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: desc,
      images: [ogImageUrl],
    }
  };
}

const isFuture = (iso: string | null) => !!iso && new Date(iso).getTime() > Date.now();

export default async function HomePage({ searchParams }: PageProps) {
  const { id } = await searchParams;

  const gate = await readerGate();
  if (gate.blocked) return <Maintenance message={gate.message} />;
  // An admin can open a scheduled devotional before it goes live.
  const preview = !!id && gate.isAdmin;

  const { currentDevotional, older, newer, announcementActive, announcementText, scriptureTranslations, translationOrder } = await getHomePageData(id, preview);

  if (!currentDevotional) {
    return (
      <ReaderShell>
        <div className="mx-auto flex max-w-[640px] flex-col gap-3 px-6 py-24 text-center">
          <h1 className="font-r-serif text-[28px] font-medium">The first devotional is on its way</h1>
          <p className="text-r-ink-2">Devotionals appear here each morning once they’re posted.</p>
        </div>
      </ReaderShell>
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com';
  const d = currentDevotional;

  return (
    <>
      {gate.paused && <PausedBanner />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: d.title || 'LWNRA Daily Devotional',
            description: d.content.length > 150 ? d.content.substring(0, 150) + '...' : d.content,
            datePublished: d.createdTime,
            dateModified: d.fetchedAt,
            inLanguage: 'en',
            articleSection: 'Daily devotional',
            keywords: ['devotional', 'Bible reflection', d.scripture].filter(Boolean).join(', '),
            image: `${siteUrl}${ogImagePath(d.id)}`,
            isPartOf: { '@type': 'WebSite', name: 'LWNRA Devotionals', url: siteUrl },
            mainEntityOfPage: { '@type': 'WebPage', '@id': `${siteUrl}/?id=${d.id}` },
            author: { '@type': 'Organization', name: 'Living Word NRA', url: siteUrl },
            publisher: {
              '@type': 'Organization',
              name: 'Living Word NRA',
              logo: { '@type': 'ImageObject', url: `${siteUrl}/icon.png` },
            },
          }).replace(/</g, '\\u003c'),
        }}
      />
      <Reader
        devotional={{
          id: d.id,
          title: d.title,
          scripture: d.scripture,
          createdTime: d.createdTime,
          content: d.content,
          prayer: d.prayer,
          reflectionQuestions: d.reflectionQuestions,
          permalinkUrl: d.permalinkUrl || undefined,
        }}
        scheduledFor={isFuture(d.publishAt) ? d.publishAt! : undefined}
        translations={scriptureTranslations}
        translationOrder={translationOrder}
        older={older}
        newer={newer}
        announcement={announcementActive && announcementText ? announcementText : undefined}
      />
    </>
  );
}
