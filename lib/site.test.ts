import { describe, expect, it } from 'vitest';
import { devotionalUrl, siteOrigin } from './site';

describe('siteOrigin', () => {
  it('drops a trailing slash', () => {
    expect(siteOrigin('https://devo.livingwordnra.com/')).toBe('https://devo.livingwordnra.com');
  });
  it('keeps a bare origin as is', () => {
    expect(siteOrigin('https://devo.livingwordnra.com')).toBe('https://devo.livingwordnra.com');
  });
  it('adds https when the scheme is missing', () => {
    expect(siteOrigin('devo.livingwordnra.com/')).toBe('https://devo.livingwordnra.com');
  });
  it('falls back when unset or invalid', () => {
    expect(siteOrigin(undefined)).toBe('https://devo.livingwordnra.com');
    expect(siteOrigin('  ')).toBe('https://devo.livingwordnra.com');
    expect(siteOrigin('http://')).toBe('https://devo.livingwordnra.com');
  });
});

describe('devotionalUrl', () => {
  it('has a single slash before the query', () => {
    expect(devotionalUrl('164421594332429_1420412766970259', siteOrigin('https://devo.livingwordnra.com/')))
      .toBe('https://devo.livingwordnra.com/?id=164421594332429_1420412766970259');
  });
});
