/**
 * uptime-monitor — Cloudflare Worker
 *
 * Every 5 minutes, checks that the devotional site answers. Posts to Discord
 * (the same webhook as the site's other alerts) when it goes down, once an hour
 * while it stays down, and when it comes back. Two failed checks in a row are
 * needed before calling it down, so a single slow response doesn't page anyone.
 *
 * Runs on Cloudflare, not Hostinger, so it still works when Hostinger doesn't.
 */

export interface Env {
  STATE: KVNamespace;
  SITE: string;
  DISCORD_WEBHOOK_URL: string;
  /** "0" = never check the database; otherwise how often, in minutes. */
  DB_CHECK_EVERY_MINUTES?: string;
}

interface Check {
  name: string;
  ok: boolean;
  detail: string;
  ms: number;
}

interface State {
  down: boolean;
  /** Consecutive failed runs. */
  failures: number;
  /** When the current outage started (ms), if down. */
  since: number | null;
  /** When Discord was last told about the current outage (ms). */
  lastAlert: number | null;
  /** What failed most recently. */
  reason: string | null;
}

const STATE_KEY = 'state';
const FAILS_BEFORE_ALERT = 2;
const REMIND_EVERY_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 15_000;

const RED = 12853075;
const GREEN = 3066993;

const initial: State = { down: false, failures: 0, since: null, lastAlert: null, reason: null };

async function check(name: string, url: string, expect: (res: Response, body: string) => string | null): Promise<Check> {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'lwnra-uptime-monitor (Cloudflare Worker)', 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cf: { cacheTtl: 0 },
    });
    const body = await res.text();
    const problem = res.ok ? expect(res, body) : `HTTP ${res.status}`;
    return { name, ok: !problem, detail: problem ?? `HTTP ${res.status}`, ms: Date.now() - started };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError';
    return { name, ok: false, detail: timedOut ? `no answer in ${TIMEOUT_MS / 1000}s` : String(err), ms: Date.now() - started };
  }
}

/** The checks for this run. The database check only runs every N minutes, if at all. */
function checksFor(env: Env, now: Date): Promise<Check>[] {
  const site = env.SITE.replace(/\/+$/, '');
  const checks = [
    // The reader's home page: pre-built, so this is Hostinger + the CDN.
    check('Home page', `${site}/`, (_r, body) => (body.includes('LWNRA') ? null : 'page loaded but looks wrong')),
    // Rendered by the Node app on each request (its data is cached, so this doesn't wake the database).
    check('Archive', `${site}/archive`, () => null),
  ];
  const every = Number(env.DB_CHECK_EVERY_MINUTES || 0);
  if (every > 0 && (now.getUTCHours() * 60 + now.getUTCMinutes()) % every < 5) {
    checks.push(
      check('Database', `${site}/api/health?db=1`, (_r, body) => {
        try {
          return JSON.parse(body).db === true ? null : 'database not answering';
        } catch {
          return 'unexpected answer';
        }
      }),
    );
  }
  return checks;
}

function duration(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}

async function notify(env: Env, title: string, description: string, color: number): Promise<void> {
  if (!env.DISCORD_WEBHOOK_URL) return;
  await fetch(env.DISCORD_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'LWNRA Uptime',
      embeds: [{ title, description, color, timestamp: new Date().toISOString() }],
    }),
  }).catch(() => {});
}

export async function run(env: Env, now = new Date()): Promise<{ state: State; checks: Check[] }> {
  const checks = await Promise.all(checksFor(env, now));
  const failed = checks.filter(c => !c.ok);
  const prev: State = { ...initial, ...((await env.STATE.get<State>(STATE_KEY, 'json')) ?? {}) };
  const t = now.getTime();
  const lines = checks.map(c => `${c.ok ? '✅' : '❌'} **${c.name}**: ${c.detail} (${c.ms} ms)`).join('\n');

  let next: State = prev;
  if (failed.length === 0) {
    if (prev.down) {
      await notify(env, '🟢 Devotional site is back up', `Down for about ${duration(t - (prev.since ?? t))}.\n\n${lines}`, GREEN);
    }
    next = initial;
  } else {
    const failures = prev.failures + 1;
    const reason = failed.map(c => `${c.name}: ${c.detail}`).join('; ');
    if (!prev.down && failures >= FAILS_BEFORE_ALERT) {
      // Count the outage from the first failed check, 5 minutes earlier.
      const since = t - (failures - 1) * 5 * 60_000;
      await notify(env, '🔴 Devotional site is down', `${env.SITE}\n\n${lines}`, RED);
      next = { down: true, failures, since, lastAlert: t, reason };
    } else if (prev.down && t - (prev.lastAlert ?? 0) >= REMIND_EVERY_MS) {
      await notify(env, '🔴 Still down', `For about ${duration(t - (prev.since ?? t))} now.\n\n${lines}`, RED);
      next = { ...prev, failures, lastAlert: t, reason };
    } else {
      next = { ...prev, failures, reason };
    }
  }

  // Only write when something changed (KV's free tier allows 1,000 writes a day).
  if (JSON.stringify(next) !== JSON.stringify(prev)) await env.STATE.put(STATE_KEY, JSON.stringify(next));
  return { state: next, checks };
}

export default {
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(run(env, new Date(event.scheduledTime)).then(() => undefined));
  },

  /** GET / shows the last known state. Read-only: anyone can open the workers.dev URL. */
  async fetch(_req: Request, env: Env): Promise<Response> {
    return Response.json((await env.STATE.get<State>(STATE_KEY, 'json')) ?? initial);
  },
};
