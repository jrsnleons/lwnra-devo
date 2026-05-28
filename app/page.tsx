import { prisma } from '@/lib/db';
import DevotionalClientWrapper from '@/components/DevotionalClientWrapper';

export const revalidate = 3600;

interface PageProps {
  searchParams: Promise<{ id?: string }>;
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

  // Fetch all devotionals (lightweight select) for the Archive Explorer
  const allDevotionalsList = await prisma.devotional.findMany({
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

  return (
    <DevotionalClientWrapper
      initialDevotional={serializedDevotional}
      allDevotionalsList={serializedAllDevotionals}
      olderUrl={olderUrl}
      newerUrl={newerUrl}
      tokenStatus={tokenStatus}
    />
  );
}
