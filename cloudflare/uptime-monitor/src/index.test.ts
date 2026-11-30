import { afterEach, describe, expect, it, vi } from 'vitest';
import { run, type Env } from './index';

// A KV namespace in memory, and fetch answering for the site and Discord.
function makeEnv() {
  const store = new Map<string, string>();
  const STATE = {
    get: async (k: string, type?: string) => {
      const v = store.get(k);
      return v == null ? null : type === 'json' ? JSON.parse(v) : v;
    },
    put: async (k: string, v: string) => void store.set(k, v),
  } as unknown as KVNamespace;
  const env: Env = { STATE, SITE: 'https://devo.example', DISCORD_WEBHOOK_URL: 'https://discord.example/hook', DB_CHECK_EVERY_MINUTES: '0' };
  return { env, store };
}

let siteUp = true;
const alerts: string[] = [];
vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
  if (url.startsWith('https://discord.example')) {
    alerts.push(JSON.parse(String(init?.body)).embeds[0].title);
    return new Response(null, { status: 204 });
  }
  return siteUp ? new Response('<title>LWNRA Devotionals</title>') : new Response('Bad gateway', { status: 502 });
});

const at = (min: number) => new Date(Date.UTC(2026, 11, 1, 0, min));

describe('uptime monitor', () => {
  afterEach(() => {
    alerts.length = 0;
    siteUp = true;
  });

  it('stays quiet and writes nothing while the site is up', async () => {
    const { env, store } = makeEnv();
    await run(env, at(0));
    await run(env, at(5));
    expect(alerts).toEqual([]);
    expect(store.size).toBe(0);
  });

  it('ignores a single failed check', async () => {
    const { env } = makeEnv();
    siteUp = false;
    await run(env, at(0));
    siteUp = true;
    await run(env, at(5));
    expect(alerts).toEqual([]);
  });

  it('alerts after two failures, reminds hourly, and says when it is back', async () => {
    const { env } = makeEnv();
    siteUp = false;
    await run(env, at(0));
    await run(env, at(5));
    expect(alerts).toEqual(['🔴 Devotional site is down']);

    await run(env, at(10)); // still down, too soon to remind
    expect(alerts).toHaveLength(1);
    await run(env, at(65)); // an hour after the first alert
    expect(alerts).toEqual(['🔴 Devotional site is down', '🔴 Still down']);

    siteUp = true;
    const { state } = await run(env, at(70));
    expect(alerts.at(-1)).toBe('🟢 Devotional site is back up');
    expect(state.down).toBe(false);
  });

  it('checks the database only when asked to', async () => {
    const { env } = makeEnv();
    const { checks } = await run(env, at(0));
    expect(checks.map(c => c.name)).toEqual(['Home page', 'Archive']);
    env.DB_CHECK_EVERY_MINUTES = '15';
    const withDb = await run(env, at(15));
    expect(withDb.checks.map(c => c.name)).toContain('Database');
  });
});
