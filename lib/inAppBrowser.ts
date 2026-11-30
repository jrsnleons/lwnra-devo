/**
 * Facebook, Instagram and Messenger open links in their own built-in browser.
 * There the site can't be added to the Home Screen and morning reminders don't
 * work, so readers are better off in Safari or Chrome.
 */
export type InAppBrowser = 'Facebook' | 'Instagram' | 'Messenger';

export function detectInAppBrowser(ua: string): InAppBrowser | null {
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/MessengerForiOS|FB_IAB\/MESSENGER|\bOrca-Android\b|Messenger/i.test(ua)) return 'Messenger';
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) return 'Facebook';
  return null;
}

/** On Android, a link that asks the system to open this page in Chrome. */
export function chromeIntentUrl(href: string): string {
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}
