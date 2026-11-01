import { assessNeonUsage, FREE_LIMIT_CU_HOURS, type NeonUsage } from '@/lib/admin/neonUsage';

/**
 * Reads this month's compute use from the Neon API. Needs NEON_API_KEY (a Neon
 * API key with read access) and NEON_PROJECT_ID. NEON_COMPUTE_LIMIT_HOURS
 * overrides the 100 CU-hour free allowance for a paid plan.
 */

const clean = (v: string | undefined) => v?.trim() ?? '';

export const neonUsageConfigured = () => !!clean(process.env.NEON_API_KEY) && !!clean(process.env.NEON_PROJECT_ID);

export async function getNeonUsage(now = Date.now()): Promise<NeonUsage> {
  const res = await fetch(`https://console.neon.tech/api/v2/projects/${clean(process.env.NEON_PROJECT_ID)}`, {
    headers: { Authorization: `Bearer ${clean(process.env.NEON_API_KEY)}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
    // Usage moves slowly; a short cache keeps admin page loads from hammering the API.
    next: { revalidate: 900 },
  });
  if (!res.ok) {
    // Neon's error body says what is wrong (bad key, wrong project) and never echoes the key.
    const detail = (await res.json().catch(() => null))?.message;
    throw new Error(`Neon API ${res.status}${typeof detail === 'string' ? `: ${detail}` : ''}`);
  }

  const body = await res.json();
  const p = body.project ?? body;
  if (typeof p.compute_time_seconds !== 'number') {
    throw new Error('Neon API response had no compute_time_seconds');
  }
  // Fall back to the calendar month (UTC) if the response leaves the billing period out.
  const d = new Date(now);
  const monthStart = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
  const monthEnd = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString();
  return assessNeonUsage({
    computeSeconds: p.compute_time_seconds,
    periodStart: p.consumption_period_start || monthStart,
    periodEnd: p.consumption_period_end || monthEnd,
    limitHours: Number(process.env.NEON_COMPUTE_LIMIT_HOURS) || FREE_LIMIT_CU_HOURS,
    now,
  });
}

/** For the admin nav dot. Never throws: an unreadable meter shouldn't break every page. */
export async function neonUsageNeedsAttention(): Promise<boolean> {
  if (!neonUsageConfigured()) return false;
  try {
    const u = await getNeonUsage();
    return u.level === 'warn' || u.level === 'critical';
  } catch {
    return false;
  }
}
