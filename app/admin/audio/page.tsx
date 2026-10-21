import Link from 'next/link';
import { PageHeader } from '@/components/admin/ui';
import AudioTab from '@/components/admin/audio/AudioTabs';

export const metadata = { title: 'Audio' };

const TABS = [
  { id: 'voices', label: 'Voices' },
  { id: 'files', label: 'Files' },
  { id: 'storage', label: 'Storage' },
  { id: 'history', label: 'History' },
  { id: 'usage', label: 'Usage' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default async function AudioPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const active: TabId = tab === 'files' || tab === 'storage' || tab === 'history' || tab === 'usage' ? tab : 'voices';

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="Audio"
        description="Who narrates each devotional, where the files are kept (browse, upload, rename, delete), and what was generated recently, and how many ElevenLabs credits it used."
      />
      <nav aria-label="Audio sections" className="flex gap-1 border-b border-rule">
        {TABS.map(t => (
          <Link
            key={t.id}
            href={t.id === 'voices' ? '/admin/audio' : `/admin/audio?tab=${t.id}`}
            aria-current={active === t.id ? 'page' : undefined}
            className={`-mb-px flex h-10 items-center border-b-2 px-3 text-[14px] font-medium no-underline ${
              active === t.id ? 'border-ink text-ink' : 'border-transparent text-ink-2 hover:text-ink'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <AudioTab tab={active} />
    </div>
  );
}
