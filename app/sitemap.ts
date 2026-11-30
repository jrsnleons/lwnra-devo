import { MetadataRoute } from 'next';
import { prisma } from '@/lib/db';
import { devotionalPath } from '@/lib/links';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com';

  // Fetch devotionals to generate dynamic routes
  let devotionals: { id: string; createdTime: Date; updatedAt: Date }[] = [];
  try {
    devotionals = await prisma.devotional.findMany({
      where: {
        OR: [
          { publishAt: null },
          { publishAt: { lte: new Date() } },
        ],
      },
      select: { id: true, createdTime: true, updatedAt: true },
      orderBy: { createdTime: 'desc' },
    });
  } catch (err) {
    console.error("Failed to fetch devotionals for sitemap:", err);
  }

  const devotionalUrls = devotionals.map((dev) => ({
    url: `${baseUrl}${devotionalPath(dev.id)}`,
    lastModified: new Date(dev.updatedAt ?? dev.createdTime),
    changeFrequency: 'monthly' as const,
    priority: 0.8,
  }));

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/archive`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    ...devotionalUrls,
  ];
}
