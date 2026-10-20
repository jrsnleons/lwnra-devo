import { getAudienceData } from '@/lib/admin/data';
import { shortDate } from '@/lib/admin/format';
import { EmptyState, PageHeader, Panel, SectionTitle } from '@/components/admin/ui';
import AnnouncementForm from '@/components/admin/audience/AnnouncementForm';

export const metadata = { title: 'Audience' };

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

export default async function AudiencePage() {
  const data = await getAudienceData();
  const totals = data.campaigns.reduce(
    (t, c) => ({ sent: t.sent + c.recipients, delivered: t.delivered + c.delivered, opened: t.opened + c.clicked }),
    { sent: 0, delivered: 0, opened: 0 },
  );

  return (
    <div className="flex flex-col gap-9">
      <PageHeader
        title="Audience"
        description="Who gets the morning notification, how many open it, and the announcement readers see on the site."
      />

      <section aria-labelledby="reach-h" className="flex flex-col gap-3.5">
        <SectionTitle id="reach-h">Morning notifications</SectionTitle>
        <dl className="tnum grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Subscribers', data.subscribers.toLocaleString(), 'devices with notifications on'],
            ['Sent', totals.sent.toLocaleString(), `last ${data.campaigns.length} notifications`],
            ['Delivered', `${pct(totals.delivered, totals.sent)}%`, `${totals.delivered.toLocaleString()} reached a device`],
            ['Opened', `${pct(totals.opened, totals.delivered)}%`, `${totals.opened.toLocaleString()} of those delivered`],
          ].map(([k, v, sub]) => (
            <Panel key={k} className="flex flex-col gap-1 px-4 py-4">
              <dt className="text-[13px] text-ink-2">{k}</dt>
              <dd className="text-[24px] font-medium leading-tight">{v}</dd>
              <dd className="text-[13px] text-ink-2">{sub}</dd>
            </Panel>
          ))}
        </dl>
        <p className="text-[13px] text-ink-2">Delivered and opened are reported by subscribers’ devices, so the newest notification fills in over the morning.</p>
      </section>

      <div className="flex flex-wrap items-start gap-8">
        <section aria-labelledby="sends-h" className="flex min-w-0 flex-[3_1_520px] flex-col gap-3.5">
          <SectionTitle id="sends-h">Each notification</SectionTitle>
          {data.campaigns.length === 0 ? (
            <EmptyState title="No notifications yet">One goes out each morning when a new devotional is synced.</EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-rule bg-surface">
              <table className="tnum w-full min-w-[520px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-rule text-[13px] text-ink-2">
                    <th scope="col" className="px-4 py-2.5 font-medium">Date</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Notification</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Sent</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Delivered</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Opened</th>
                  </tr>
                </thead>
                <tbody>
                  {data.campaigns.map(c => (
                    <tr key={c.id} className="border-b border-rule last:border-b-0">
                      <td className="whitespace-nowrap px-4 py-3 text-ink-2">{shortDate(c.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="font-reading text-[15px]">{c.title}</div>
                        <div className="text-[13px] text-ink-2">{c.body}</div>
                      </td>
                      <td className="px-4 py-3 text-right">{c.recipients.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right">{c.delivered.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right">
                        {c.clicked.toLocaleString()} <span className="text-ink-2">· {pct(c.clicked, c.delivered)}%</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="ann-h" className="flex min-w-0 flex-[2_1_300px] flex-col gap-3.5">
          <SectionTitle id="ann-h">Announcement</SectionTitle>
          <Panel className="p-5">
            <AnnouncementForm active={data.announcementActive} text={data.announcementText} />
          </Panel>
        </section>
      </div>
    </div>
  );
}
