import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { prisma } from './db';
import { withStringLists } from './stringList';
import { DEFAULT_TRANSLATIONS } from './translations';
import { getBibleSettings } from './services/translationSettings';

// Tag used to invalidate all cached homepage reads. Call revalidateTag(DEVOTIONALS_TAG)
// from any write path (create / edit / delete / scrape) for an immediate refresh.
export const DEVOTIONALS_TAG = 'devotionals';

// Time ceiling (seconds) so future-scheduled devotionals (publishAt) go live without
// an explicit write event. Tag invalidation handles the immediate cases; this bounds
// the scheduled-publish case. Kept long on purpose: each refresh wakes the scale-to-zero
// database, and a short ceiling kept it awake around the clock.
const REVALIDATE_SECONDS = 6 * 60 * 60;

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

export interface Neighbor {
  id: string;
  title: string;
  createdTime: string;
}

export interface HomePageData {
  currentDevotional: SerializedDevotional | null;
  older: Neighbor | null;
  newer: Neighbor | null;
  tokenStatus: string;
  announcementActive: boolean;
  announcementText: string;
  scriptureTranslations: { translation: string; reference: string; verseText: string }[];
  /** The translations the admin offers, in order. */
  translationOrder: string[];
}

// Live means not scheduled, or scheduled for a time that has passed.
const live = () => ({ OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }] });

const neighbor = (d: { id: string; title: string; createdTime: Date } | null): Neighbor | null =>
  d ? { id: d.id, title: d.title, createdTime: d.createdTime.toISOString() } : null;

// Cross-request data cache. Keyed by the requested id ('' for the default view)
// and by whether scheduled devotionals may be shown (an admin previewing one).
const getHomePageDataCached = unstable_cache(
  async (id: string, preview: boolean): Promise<HomePageData> => {
    let currentDevotional: DevotionalRow | null = null;

    if (id) {
      const row = await prisma.devotional.findFirst({
        where: preview ? { id } : { id, ...live() },
      });
      currentDevotional = row && withStringLists(row);
    }

    if (!currentDevotional) {
      const row = await prisma.devotional.findFirst({
        where: live(),
        orderBy: { createdTime: 'desc' },
      });
      currentDevotional = row && withStringLists(row);
    }

    if (!currentDevotional) {
      return {
        currentDevotional: null,
        older: null,
        newer: null,
        tokenStatus: 'ACTIVE',
        announcementActive: false,
        announcementText: '',
        scriptureTranslations: [],
        translationOrder: DEFAULT_TRANSLATIONS,
      };
    }

    const select = { id: true, title: true, createdTime: true } as const;
    const [olderDev, newerDev, systemMetas, scriptureVerses, bible] = await Promise.all([
      prisma.devotional.findFirst({
        where: { createdTime: { lt: currentDevotional.createdTime }, ...live() },
        orderBy: { createdTime: 'desc' },
        select,
      }),
      // Scheduled devotionals stay out of "next" until they go live.
      prisma.devotional.findFirst({
        where: { createdTime: { gt: currentDevotional.createdTime }, ...live() },
        orderBy: { createdTime: 'asc' },
        select,
      }),
      prisma.systemMeta.findMany({
        where: { key: { in: ['FB_TOKEN_STATUS', 'ANNOUNCEMENT_ACTIVE', 'ANNOUNCEMENT_TEXT'] } },
      }),
      prisma.scriptureVerse.findMany({
        where: { devotionalId: currentDevotional.id },
        select: { translation: true, reference: true, verseText: true },
      }),
      getBibleSettings(),
    ]);

    return {
      currentDevotional: serialize(currentDevotional),
      older: neighbor(olderDev),
      newer: neighbor(newerDev),
      tokenStatus: systemMetas.find((m) => m.key === 'FB_TOKEN_STATUS')?.value || 'ACTIVE',
      announcementActive: systemMetas.find((m) => m.key === 'ANNOUNCEMENT_ACTIVE')?.value === 'true',
      announcementText: systemMetas.find((m) => m.key === 'ANNOUNCEMENT_TEXT')?.value || '',
      scriptureTranslations: scriptureVerses,
      translationOrder: bible.translations,
    };
  },
  ['home-page-data'],
  { tags: [DEVOTIONALS_TAG], revalidate: REVALIDATE_SECONDS }
);

// React cache() dedupes the call within a single request, so generateMetadata and the
// page component share one result instead of hitting the data cache (and DB) twice.
export const getHomePageData = cache((id?: string, preview = false): Promise<HomePageData> =>
  getHomePageDataCached(id ?? '', preview)
);

export interface ArchiveEntry {
  id: string;
  title: string;
  scripture: string;
  createdTime: string;
}

/** Every live devotional, newest first, for the archive calendar and search. */
export const getArchive = unstable_cache(
  async (): Promise<ArchiveEntry[]> => {
    const rows = await prisma.devotional.findMany({
      where: live(),
      select: { id: true, title: true, scripture: true, createdTime: true },
      orderBy: { createdTime: 'desc' },
    });
    return rows.map(r => ({ ...r, createdTime: r.createdTime.toISOString() }));
  },
  ['archive-list'],
  { tags: [DEVOTIONALS_TAG], revalidate: REVALIDATE_SECONDS }
);

/** Live devotionals whose title, passage or text mention `q`. */
export async function searchDevotionals(q: string): Promise<ArchiveEntry[]> {
  const term = q.trim().slice(0, 80);
  if (!term) return [];
  const rows = await prisma.devotional.findMany({
    where: {
      AND: [
        live(),
        {
          OR: [
            { title: { contains: term } },
            { scripture: { contains: term } },
            { content: { contains: term } },
            { prayer: { contains: term } },
          ],
        },
      ],
    },
    select: { id: true, title: true, scripture: true, createdTime: true },
    orderBy: { createdTime: 'desc' },
    take: 60,
  });
  return rows.map(r => ({ ...r, createdTime: r.createdTime.toISOString() }));
}
