import { describe, expect, it } from 'vitest';
import { chromeIntentUrl, detectInAppBrowser } from './inAppBrowser';

describe('detectInAppBrowser', () => {
  it('spots the Facebook, Instagram and Messenger browsers', () => {
    expect(detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]')).toBe('Facebook');
    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) Chrome/124.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/460.0]')).toBe('Facebook');
    expect(detectInAppBrowser('Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 350.0')).toBe('Instagram');
    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) [FB_IAB/Orca-Android;FBAV/450.0] Messenger')).toBe('Messenger');
  });

  it('leaves real browsers alone', () => {
    expect(detectInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1')).toBeNull();
    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) Chrome/124.0 Mobile Safari/537.36')).toBeNull();
  });
});

describe('chromeIntentUrl', () => {
  it('keeps the path and query and falls back to the page itself', () => {
    expect(chromeIntentUrl('https://devo.livingwordnra.com/d/123?x=1')).toBe(
      'intent://devo.livingwordnra.com/d/123?x=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fdevo.livingwordnra.com%2Fd%2F123%3Fx%3D1;end',
    );
  });
});
