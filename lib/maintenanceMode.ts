/**
 * Hard maintenance switch driven by the MAINTENANCE_MODE environment variable.
 * Unlike the admin pause (stored in the database), this needs no database, so it
 * works when the database is unreachable. Set it in Vercel and redeploy.
 */
export function isHardMaintenance(env: Record<string, string | undefined> = process.env): boolean {
  return env.MAINTENANCE_MODE === 'true';
}

/** Admin pages, static files (anything with a dot) and framework internals stay reachable. */
export function showsMaintenancePage(pathname: string): boolean {
  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) return false;
  if (pathname.startsWith('/_next')) return false;
  return !/\.[a-z0-9]+$/i.test(pathname);
}
