import Reader from '@/components/reader/Reader';
import ReaderShell from '@/components/reader/ReaderShell';
import PausedBanner from '@/components/reader/PausedBanner';
import type { HomePageData } from '@/lib/queries';
import { ogImagePath } from '@/lib/og';
import { devotionalPath } from '@/lib/links';
import { siteUrl } from '@/lib/devotionalMetadata';

const isFuture = (iso: string | null) => !!iso && new Date(iso).getTime() > Date.now();

/**
 * One devotional page. Shared by the pre-built reader pages (`/`, `/d/[id]`)
 * and the admin preview, so it must not read cookies or the request.
 */
export default function DevotionalView({
  data,
  paused = false,
  linkToToday = false,
}: {
  data: HomePageData;
  /** Admin preview while readers see the "back soon" page. */
  paused?: boolean;
  /** Point "next" at the home page when today's devotional isn't posted yet. */
  linkToToday?: boolean;
}) {
  const { currentDevotional, older, newer, announcementActive, announcementText, scriptureTranslations, translationOrder } = data;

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

  const site = siteUrl();
  const d = currentDevotional;

  return (
    <>
      {paused && <PausedBanner />}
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
            image: `${site}${ogImagePath(d.id)}`,
            isPartOf: { '@type': 'WebSite', name: 'LWNRA Devotionals', url: site },
            mainEntityOfPage: { '@type': 'WebPage', '@id': `${site}${devotionalPath(d.id)}` },
            author: { '@type': 'Organization', name: 'Living Word NRA', url: site },
            publisher: {
              '@type': 'Organization',
              name: 'Living Word NRA',
              logo: { '@type': 'ImageObject', url: `${site}/icon.png` },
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
        linkToToday={linkToToday}
        announcement={announcementActive && announcementText ? announcementText : undefined}
      />
    </>
  );
}
