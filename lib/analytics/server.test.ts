import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ prisma: {} }));
const { countryFrom, isBot, parseUserAgent, sourceHost, toRows } = await import('./server');

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const FB_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/460.0]';
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

describe('parseUserAgent', () => {
  it('reads common phones and desktops', () => {
    expect(parseUserAgent(IPHONE_SAFARI)).toEqual({ device: 'phone', browser: 'Safari', os: 'iOS' });
    expect(parseUserAgent(FB_ANDROID)).toEqual({ device: 'phone', browser: 'Facebook app', os: 'Android' });
    expect(parseUserAgent(MAC_CHROME)).toEqual({ device: 'desktop', browser: 'Chrome', os: 'macOS' });
  });
});

describe('isBot', () => {
  it('drops link previews and crawlers, keeps browsers', () => {
    expect(isBot('facebookexternalhit/1.1')).toBe(true);
    expect(isBot('Googlebot/2.1')).toBe(true);
    expect(isBot('')).toBe(true);
    expect(isBot(IPHONE_SAFARI)).toBe(false);
  });
});

describe('sourceHost', () => {
  it('folds a site\'s link hosts into one source', () => {
    expect(sourceHost('m.facebook.com')).toBe('facebook.com');
    expect(sourceHost('LM.Facebook.com')).toBe('facebook.com');
    expect(sourceHost('www.example.org')).toBe('example.org');
    expect(sourceHost(null)).toBeNull();
  });
});

describe('countryFrom', () => {
  it('takes a two-letter code from a known header', () => {
    expect(countryFrom(new Headers({ 'cf-ipcountry': 'ph' }))).toBe('PH');
    expect(countryFrom(new Headers({ 'x-country-code': 'XX' }))).toBeNull();
    expect(countryFrom(new Headers())).toBeNull();
  });
});

describe('toRows', () => {
  const ctx = { ua: IPHONE_SAFARI, country: 'PH', now: new Date('2026-11-30T20:30:00Z') };
  const good = { type: 'page_view', path: '/d/abc', visitor: 'a1b2c3d4e5f6a1b2c3d4e5f6', returning: true, standalone: true, referrer: 'Facebook.com' };

  it('keeps valid events and stamps the Manila day and device', () => {
    const [row] = toRows({ events: [good] }, ctx);
    expect(row).toMatchObject({
      day: '2026-12-01', // 04:30 the next morning in Manila
      type: 'page_view',
      path: '/d/abc',
      device: 'phone',
      os: 'iOS',
      country: 'PH',
      referrer: 'facebook.com',
      returning: true,
      standalone: true,
      detail: null,
    });
  });

  it('drops unknown types, bad visitors, bad paths and unknown vitals', () => {
    const rows = toRows(
      {
        events: [
          { ...good, type: 'nope' },
          { ...good, visitor: 'not hex!' },
          { ...good, path: 'https://evil.example/' },
          { ...good, type: 'vital', name: 'FID', value: 10 },
          { ...good, type: 'vital', name: 'LCP', value: 1800 },
        ],
      },
      ctx,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'vital', name: 'LCP', value: 1800 });
  });

  it('keeps error text only for error events and caps batch size', () => {
    const rows = toRows({ events: Array.from({ length: 40 }, () => ({ ...good, detail: 'x' })) }, ctx);
    expect(rows).toHaveLength(25);
    expect(rows[0].detail).toBeNull();
    const [err] = toRows({ events: [{ ...good, type: 'error', name: 'error', detail: 'boom' }] }, ctx);
    expect(err.detail).toBe('boom');
  });

  it('ignores bodies without an events array', () => {
    expect(toRows(null, ctx)).toEqual([]);
    expect(toRows({ events: 'x' }, ctx)).toEqual([]);
  });
});
