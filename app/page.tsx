import { prisma } from '@/lib/db';
import DevotionalClientWrapper from '@/components/DevotionalClientWrapper';
import type { Metadata } from 'next';

export const revalidate = 3600;

interface PageProps {
  searchParams: Promise<{ id?: string }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { id } = await searchParams;
  let currentDevotional;
  if (id) {
    currentDevotional = await prisma.devotional.findUnique({
      where: { id }
    });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com';

  if (!id || !currentDevotional) {
    // Sharing the website homepage only
    const title = "LWNRA Devotionals";
    const desc = "Daily reflection and devotionals from Living Word NRA";
    const ogImageUrl = "/screenshots/home-desktop.jpg";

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
            height: 675,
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
  
  const ogSearchParams = new URLSearchParams();
  ogSearchParams.set('title', currentDevotional.title);
  if (currentDevotional.scripture) ogSearchParams.set('scripture', currentDevotional.scripture);
  const dateFormatted = new Date(currentDevotional.createdTime).toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila'
  });
  ogSearchParams.set('date', dateFormatted);
  
  const ogImageUrl = `/api/og?${ogSearchParams.toString()}`;

  return {
    title,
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

export default async function DashboardPage({ searchParams }: PageProps) {
  const { id } = await searchParams;
  
  let currentDevotional;
  if (id) {
    currentDevotional = await prisma.devotional.findUnique({
      where: { id }
    });
  }

  if (!currentDevotional) {
    currentDevotional = await prisma.devotional.findFirst({
      where: {
        OR: [
          { publishAt: null },
          { publishAt: { lte: new Date() } },
        ],
      },
      orderBy: { createdTime: 'desc' }
    });
  }

  if (!currentDevotional) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#faf8f4] dark:bg-[#0c0b09]">
        <div className="text-center space-y-3">
          <p className="text-sm italic font-serif text-[#5a5550]">No devotionals found.</p>
        </div>
      </div>
    );
  }

  const olderDev = await prisma.devotional.findFirst({
    where: { createdTime: { lt: currentDevotional.createdTime } },
    orderBy: { createdTime: 'desc' }
  });

  const newerDev = await prisma.devotional.findFirst({
    where: { createdTime: { gt: currentDevotional.createdTime } },
    orderBy: { createdTime: 'asc' }
  });

  const statusRecord = await prisma.systemMeta.findUnique({
    where: { key: 'FB_TOKEN_STATUS' }
  });
  const tokenStatus = statusRecord?.value || 'ACTIVE';

  const announcementActiveMeta = await prisma.systemMeta.findUnique({
    where: { key: 'ANNOUNCEMENT_ACTIVE' }
  });
  const announcementTextMeta = await prisma.systemMeta.findUnique({
    where: { key: 'ANNOUNCEMENT_TEXT' }
  });
  
  const announcementActive = announcementActiveMeta?.value === 'true';
  const announcementText = announcementTextMeta?.value || '';

  // Fetch all devotionals (lightweight select) for the Archive Explorer
  const allDevotionalsList = await prisma.devotional.findMany({
    where: {
      OR: [
        { publishAt: null },
        { publishAt: { lte: new Date() } },
      ],
    },
    select: {
      id: true,
      title: true,
      createdTime: true,
    },
    orderBy: {
      createdTime: 'desc',
    },
  });

  const olderUrl = olderDev ? `/?id=${olderDev.id}` : null;
  const newerUrl = newerDev ? `/?id=${newerDev.id}` : null;

  // Fetch cached multi-translation scripture verses
  const scriptureVerses = await prisma.scriptureVerse.findMany({
    where: { devotionalId: currentDevotional.id },
    select: { translation: true, reference: true, verseText: true },
  });

  // Convert Date objects to strings/ISO strings to pass across the server-client boundary safely
  const serializedDevotional = {
    ...currentDevotional,
    createdTime: currentDevotional.createdTime.toISOString(),
    fetchedAt: currentDevotional.fetchedAt.toISOString(),
  };

  const serializedAllDevotionals = allDevotionalsList.map(dev => ({
    ...dev,
    createdTime: dev.createdTime.toISOString(),
  }));

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com';

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            "headline": serializedDevotional.title || "LWNRA Daily Devotional",
            "description": serializedDevotional.content.substring(0, 150) + "...",
            "datePublished": serializedDevotional.createdTime,
            "dateModified": serializedDevotional.fetchedAt,
            "mainEntityOfPage": {
              "@type": "WebPage",
              "@id": `${siteUrl}/?id=${serializedDevotional.id}`
            },
            "author": {
              "@type": "Organization",
              "name": "Living Word NRA",
              "url": siteUrl
            },
            "publisher": {
              "@type": "Organization",
              "name": "Living Word NRA",
              "logo": {
                "@type": "ImageObject",
                "url": `${siteUrl}/icon.png`
              }
            }
          })
        }}
      />
      <DevotionalClientWrapper
        initialDevotional={serializedDevotional}
        allDevotionalsList={serializedAllDevotionals}
        olderUrl={olderUrl}
        newerUrl={newerUrl}
        tokenStatus={tokenStatus}
        scriptureTranslations={scriptureVerses}
        announcementActive={announcementActive}
        announcementText={announcementText}
      />
    </>
  );
}
