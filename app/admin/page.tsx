import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTodayData } from '@/lib/admin/data';
import { longDayLabel, monthDay, plural, timeLabel } from '@/lib/admin/format';
import { addDays } from '@/lib/format/manila';
import { FetchFromFacebookButton } from '@/components/admin/actions';
import { btn, PageHeader, Panel, SectionTitle } from '@/components/admin/ui';
import WeekStrip from '@/components/admin/today/WeekStrip';
import NeedsYou from '@/components/admin/today/NeedsYou';
import SystemSummary from '@/components/admin/today/SystemSummary';
import Insights from '@/components/admin/today/Insights';
import { getInsights } from '@/lib/admin/insights';
import { getVisits } from '@/lib/services/vercelAnalytics';

export const metadata = { title: 'Today' };

export default async function TodayPage() {
  const [data, insights, visits] = await Promise.all([getTodayData(), getInsights(), getVisits(30)]);
  const { todayKey, week } = data;

  const today = week.find(w => w.dayKey === todayKey)?.devotional ?? null;
  const emptyAhead = week.filter(w => w.dayKey >= todayKey && !w.devotional).length;
  const summary = [
    today
      ? today.state === 'published'
        ? `Today’s devotional went out at ${timeLabel(today.publishAt ?? today.createdTime)}.`
        : `Today’s devotional goes live at ${timeLabel(today.publishAt!)}.`
      : 'Nothing is posted for today yet.',
    emptyAhead > 0
      ? `${emptyAhead === 1 ? 'One day' : `${emptyAhead === 2 ? 'Two' : emptyAhead} days`} this week still ${emptyAhead === 1 ? 'needs' : 'need'} one.`
      : 'The rest of the week is covered.',
  ].join(' ');

  const push = data.latestPush;
  const openRate = push && push.delivered > 0 ? Math.round((push.clicked / push.delivered) * 100) : null;
  const avg = push?.avgOpenRate != null ? Math.round(push.avgOpenRate * 100) : null;

  return (
    <div className="flex flex-col gap-9">
      <PageHeader title={longDayLabel(todayKey)} description={summary}>
        <FetchFromFacebookButton />
        <Link href="/admin/devotionals/new" className={btn('primary')}>
          <Plus size={16} aria-hidden="true" /> New devotional
        </Link>
      </PageHeader>

      <section aria-labelledby="week-h" className="flex flex-col gap-3.5">
        <SectionTitle
          id="week-h"
          aside={
            <span className="tnum text-[14px] text-ink-2">
              {monthDay(week[0].dayKey)} – {monthDay(addDays(week[0].dayKey, 6))}
            </span>
          }
        >
          This week
        </SectionTitle>
        <WeekStrip week={week} todayKey={todayKey} />
      </section>

      <div className="flex flex-wrap items-start gap-8">
        <section aria-labelledby="attn-h" className="flex min-w-0 flex-[3_1_520px] flex-col gap-3.5">
          <h2 id="attn-h" className="text-[16px] font-semibold">
            Needs you {data.attention.length > 0 && <span className="tnum font-medium text-ink-2">{data.attention.length}</span>}
          </h2>
          <NeedsYou items={data.attention} />
        </section>

        <div className="flex min-w-0 flex-[2_1_300px] flex-col gap-7">
          <section aria-labelledby="push-h" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 id="push-h" className="text-[16px] font-semibold">Latest notification</h2>
              <Link href="/admin/audience" className="text-[14px] text-gold-ink">Audience</Link>
            </div>
            {push ? (
              <Panel className="px-5 py-4">
                <p className="mb-3.5 font-reading text-[15px]">“{push.title}”</p>
                <dl className="tnum grid grid-cols-3 gap-3">
                  <div><dt className="text-[13px] text-ink-2">Sent</dt><dd className="text-[20px] font-medium">{push.recipients.toLocaleString()}</dd></div>
                  <div><dt className="text-[13px] text-ink-2">Delivered</dt><dd className="text-[20px] font-medium">{push.delivered.toLocaleString()}</dd></div>
                  <div><dt className="text-[13px] text-ink-2">Opened</dt><dd className="text-[20px] font-medium">{push.clicked.toLocaleString()}</dd></div>
                </dl>
                {openRate !== null && (
                  <p className="mt-3.5 text-[13px] text-ink-2">
                    {openRate}% of delivered opened it.{avg !== null && ` Your 30-send average is ${avg}%.`}
                  </p>
                )}
              </Panel>
            ) : (
              <Panel className="px-5 py-4 text-ink-2">No notifications have been sent yet.</Panel>
            )}
          </section>

          <SystemSummary lastSync={data.lastSync} tokenDays={data.tokenDays} tokenNeverExpires={data.tokenNeverExpires} />

          <p className="text-[13px] text-ink-2">{plural(data.totalDevotionals, 'devotional')} in the archive.</p>
        </div>
      </div>

      <section aria-labelledby="insights-h" className="flex flex-col gap-3.5">
        <SectionTitle id="insights-h">How it’s going</SectionTitle>
        <Insights data={insights} visits={visits} />
      </section>
    </div>
  );
}
