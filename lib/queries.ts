import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { prisma } from './db';

// Tag used to invalidate all cached homepage reads. Call revalidateTag(DEVOTIONALS_TAG)
// from any write path (create / edit / delete / scrape) for an immediate refresh.
export const DEVOTIONALS_TAG = 'devotionals';

// Time ceiling (seconds) so future-scheduled devotionals (publishAt) go live without
// an explicit write event. Tag invalidation handles the immediate cases; this bounds
// the scheduled-publish case.
const REVALIDATE_SECONDS = 300;

export interface SerializedDevotional {
  id: string;
  createdTime: string;
  permalinkUrl: string;
  scripture: string;
  verses: string[];
  reflectionQuestions: string[];
  content: string;
  title: string;
  prayer: string;
  publishAt: string | null;
  fetchedAt: string;
  updatedAt: string;
}

interface DevotionalRow {
  id: string;
  createdTime: Date;
  permalinkUrl: string;
  scripture: string;
  verses: string[];
  reflectionQuestions: string[];
  content: string;
  title: string;
  prayer: string;
  publishAt: Date | null;
  fetchedAt: Date;
  updatedAt: Date;
}

function serialize(d: DevotionalRow): SerializedDevotional {
  return {
    ...d,
    createdTime: d.createdTime.toISOString(),
    publishAt: d.publishAt ? d.publishAt.toISOString() : null,
    fetchedAt: d.fetchedAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
}

export interface HomePageData {
  currentDevotional: SerializedDevotional | null;
  olderUrl: string | null;
  newerUrl: string | null;
  tokenStatus: string;
  announcementActive: boolean;
  announcementText: string;
  scriptureTranslations: { translation: string; reference: string; verseText: string }[];
}

// Cross-request data cache. Keyed by the requested id ('' for the default view).
const getHomePageDataCached = unstable_cache(
  async (id: string): Promise<HomePageData> => {
    let currentDevotional: DevotionalRow | null = null;

    if (id) {
      currentDevotional = await prisma.devotional.findUnique({ where: { id } });
    }

    if (!currentDevotional) {
      currentDevotional = await prisma.devotional.findFirst({
        where: {
          OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }],
        },
        orderBy: { createdTime: 'desc' },
      });
    }

    if (!currentDevotional) {
      return {
        currentDevotional: null,
        olderUrl: null,
        newerUrl: null,
        tokenStatus: 'ACTIVE',
        announcementActive: false,
        announcementText: '',
        scriptureTranslations: [],
      };
    }

    const [olderDev, newerDev, systemMetas, scriptureVerses] = await Promise.all([
      prisma.devotional.findFirst({
        where: { createdTime: { lt: currentDevotional.createdTime } },
        orderBy: { createdTime: 'desc' },
        select: { id: true },
      }),
      prisma.devotional.findFirst({
        where: { createdTime: { gt: currentDevotional.createdTime } },
        orderBy: { createdTime: 'asc' },
        select: { id: true },
      }),
      prisma.systemMeta.findMany({
        where: { key: { in: ['FB_TOKEN_STATUS', 'ANNOUNCEMENT_ACTIVE', 'ANNOUNCEMENT_TEXT'] } },
      }),
      prisma.scriptureVerse.findMany({
        where: { devotionalId: currentDevotional.id },
        select: { translation: true, reference: true, verseText: true },
      }),
    ]);

    return {
      currentDevotional: serialize(currentDevotional),
      olderUrl: olderDev ? `/?id=${olderDev.id}` : null,
      newerUrl: newerDev ? `/?id=${newerDev.id}` : null,
      tokenStatus: systemMetas.find((m) => m.key === 'FB_TOKEN_STATUS')?.value || 'ACTIVE',
      announcementActive: systemMetas.find((m) => m.key === 'ANNOUNCEMENT_ACTIVE')?.value === 'true',
      announcementText: systemMetas.find((m) => m.key === 'ANNOUNCEMENT_TEXT')?.value || '',
      scriptureTranslations: scriptureVerses,
    };
  },
  ['home-page-data'],
  { tags: [DEVOTIONALS_TAG], revalidate: REVALIDATE_SECONDS }
);

// React cache() dedupes the call within a single request, so generateMetadata and the
// page component share one result instead of hitting the data cache (and DB) twice.
export const getHomePageData = cache((id?: string): Promise<HomePageData> =>
  getHomePageDataCached(id ?? '')
);
