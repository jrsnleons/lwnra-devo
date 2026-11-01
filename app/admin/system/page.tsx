import { getSystemData } from '@/lib/admin/data';
import { explainSyncError, tokenExpiry } from '@/lib/admin/status';
import { plural, stamp } from '@/lib/admin/format';
import { FetchFromFacebookButton } from '@/components/admin/actions';
import { EmptyState, PageHeader, SectionTitle, Tag } from '@/components/admin/ui';
import Connections from '@/components/admin/system/Connections';
import ParserTester from '@/components/admin/system/ParserTester';
import Translations from '@/components/admin/system/Translations';
import PauseSite from '@/components/admin/system/PauseSite';
import DatabaseUsage from '@/components/admin/system/DatabaseUsage';
import { getNeonUsage, neonUsageConfigured } from '@/lib/services/neonUsage';
import { getMaintenance } from '@/lib/services/siteStatus';
import type { ProviderId } from '@/lib/translations';

export const metadata = { title: 'System' };

export default async function SystemPage() {
  // The pause never touches the database, so it still works when the rest of this page can't load.
  const usageConfigured = neonUsageConfigured();
  const [data, pause, usage] = await Promise.all([
    getSystemData().catch(() => null),
    getMaintenance(true),
    usageConfigured
      ? getNeonUsage().catch((err: unknown) => {
          console.error('neon-usage', err);
          return err instanceof Error ? err.message : 'Unknown error';
        })
      : null,
  ]);
  const expiry = data ? tokenExpiry(data.tokenCreatedAt) : null;
  const lastFailure = data?.logs.find(l => l.status !== 'SUCCESS');

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="System"
        description="The services the devotionals depend on, the nightly Facebook sync, and a way to check how a post will be read."
      />

      <section id="pause" aria-labelledby="pause-h" className="flex scroll-mt-6 flex-col gap-3.5">
        <SectionTitle id="pause-h">Emergency pause</SectionTitle>
        <PauseSite on={pause.on} message={pause.message} since={pause.since} />
      </section>

      <section aria-labelledby="usage-h" className="flex flex-col gap-3.5">
        <SectionTitle id="usage-h">Database usage</SectionTitle>
        <DatabaseUsage usage={typeof usage === 'string' ? null : usage} error={typeof usage === 'string' ? usage : null} configured={usageConfigured} />
      </section>

      {!data ? (
        <EmptyState title="The database isn’t answering">
          Everything below needs it, so it is hidden for now. The emergency pause above still works. Reload in a minute, or check the Neon dashboard.
        </EmptyState>
      ) : (
        <>
      <section aria-labelledby="conn-h" className="flex flex-col gap-3.5">
        <SectionTitle id="conn-h">Connections</SectionTitle>
        <Connections
          tokenDays={data.tokenDays}
          tokenCreatedAt={data.tokenCreatedAt}
          tokenExpiresAt={expiry ? expiry.toISOString() : null}
          webhookHint={data.webhookHint}
          missingVersesCount={data.missingVersesCount}
        />
      </section>

      <section id="bible" aria-labelledby="bible-h" className="flex scroll-mt-6 flex-col gap-3.5">
        <SectionTitle id="bible-h">Bible translations</SectionTitle>
        <Translations translations={data.bible.translations} provider={data.bible.provider as ProviderId} />
      </section>

      <section id="sync" aria-labelledby="sync-h" className="flex scroll-mt-6 flex-col gap-3.5">
        <SectionTitle id="sync-h" aside={<FetchFromFacebookButton label="Run now" size="sm" />}>
          Nightly sync
        </SectionTitle>
        <p className="text-[14px] text-ink-2">
          Runs at 4:15 AM and adds new devotionals from the church’s Facebook page.{' '}
          {data.logs.length > 0 && (
            <>
              {data.successCount} of the last {plural(data.logs.length, 'run')} succeeded
              {lastFailure ? `, most recently failed ${stamp(lastFailure.triggeredAt)}` : ''}.
            </>
          )}
        </p>
        {data.logs.length === 0 ? (
          <EmptyState title="No runs yet">The first nightly run will show here.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-rule bg-surface">
            <table className="tnum w-full min-w-[560px] border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-rule text-[13px] text-ink-2">
                  <th scope="col" className="w-[200px] px-4 py-2.5 font-medium">When</th>
                  <th scope="col" className="w-[110px] px-4 py-2.5 font-medium">Result</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.slice(0, 14).map(l => {
                  const ok = l.status === 'SUCCESS';
                  return (
                    <tr key={l.id} className="border-b border-rule align-top last:border-b-0">
                      <td className="whitespace-nowrap px-4 py-3 text-ink-2">{stamp(l.triggeredAt)}</td>
                      <td className="px-4 py-3">{ok ? <Tag tone="ok">Done</Tag> : <Tag tone="bad">Failed</Tag>}</td>
                      <td className="px-4 py-3">
                        {ok ? (
                          <span className="text-ink-2">
                            {l.postsSynced === 0 ? 'No new posts' : `${plural(l.postsSynced, 'new devotional')}`}
                          </span>
                        ) : (
                          <div className="flex flex-col gap-1.5">
                            <span>{explainSyncError(l.errorMessage)}</span>
                            {l.errorMessage && (
                              <details className="text-[13px] text-ink-2">
                                <summary className="cursor-pointer select-none">Technical details</summary>
                                <pre className="mt-1.5 whitespace-pre-wrap break-words rounded bg-paper p-2.5 font-mono text-[13px] text-ink">{l.errorMessage}</pre>
                              </details>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="parser" aria-labelledby="parser-h" className="flex scroll-mt-6 flex-col gap-3.5">
        <SectionTitle id="parser-h">Test a Facebook post</SectionTitle>
        <p className="text-[14px] text-ink-2">If a post was skipped or came in wrong, paste it here to see which part the sync could not find.</p>
        <ParserTester />
      </section>
        </>
      )}
    </div>
  );
}
