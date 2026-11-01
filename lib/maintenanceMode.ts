/**
 * Hard maintenance switch driven by environment variables, plus the static page shown
 * to readers while the site is paused. Needs no database. Change the variables in
 * Vercel and redeploy.
 *
 *   MAINTENANCE_MODE     "true" turns the switch on
 *   MAINTENANCE_MESSAGE  optional text shown to readers (plain text)
 */
type Env = Record<string, string | undefined>;

export const DEFAULT_MESSAGE =
  'We’re making a few improvements to the devotionals. Please check back again soon.';

export function isHardMaintenance(env: Env = process.env): boolean {
  return env.MAINTENANCE_MODE === 'true';
}

export function maintenanceMessage(env: Env = process.env): string {
  return env.MAINTENANCE_MESSAGE?.trim().slice(0, 280) || DEFAULT_MESSAGE;
}

/** Admin pages, the nightly jobs, static files (anything with a dot) and framework internals stay reachable. */
export function showsMaintenancePage(pathname: string): boolean {
  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) return false;
  if (pathname.startsWith('/_next') || pathname === '/api/scrape' || pathname.startsWith('/api/cron/')) return false;
  return !/\.[a-z0-9]+$/i.test(pathname);
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderMaintenanceHtml(message: string): string {
  const text = escapeHtml(message);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>We’ll be right back · LWNRA Devotionals</title>
<style>
  :root { --bg:#faf7f2; --ink:#2b2620; --ink2:#6b6258; --gold:#9a7b3f; }
  @media (prefers-color-scheme: dark) { :root { --bg:#16130f; --ink:#f1ebe0; --ink2:#a89f92; --gold:#c9a45c; } }
  * { box-sizing: border-box; }
  body { margin:0; min-height:100dvh; display:grid; place-items:center; padding:64px 24px;
    background:var(--bg); color:var(--ink); font-family: Georgia, "Times New Roman", serif; text-align:center; }
  main { max-width:440px; display:flex; flex-direction:column; align-items:center; gap:20px; }
  .eyebrow { margin:0; font:500 13px system-ui, sans-serif; letter-spacing:.14em; text-transform:uppercase; color:var(--gold); }
  h1 { margin:0; font-size:30px; font-weight:500; line-height:1.2; }
  p { margin:0; font-size:18px; line-height:1.6; color:var(--ink2); }
  a { color:var(--gold); text-underline-offset:3px; }
</style>
</head>
<body>
<main>
  <svg width="34" height="34" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2v18M5 8h12" stroke="var(--gold)" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>
  <p class="eyebrow">Living Word NRA</p>
  <h1>We’ll be right back</h1>
  <p>${text}</p>
  <p>In the meantime, you can read the devotionals on our <a href="https://www.facebook.com/lwnra" rel="noopener">Facebook page</a>.</p>
  <p style="font-size:14px">Thank you for your patience.</p>
</main>
</body>
</html>
`;
}
