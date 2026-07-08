/**
 * Cloudflare Workers Analytics Service
 *
 * Reads Workers request usage from Cloudflare's GraphQL Analytics API so the
 * admin dashboard can show whether the free-tier daily request limit is still
 * comfortably within budget.
 *
 * NOTE: The R2 S3-compatible keys (R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY)
 * CANNOT read analytics — they only touch the bucket. This service needs a
 * Cloudflare API token (CLOUDFLARE_API_TOKEN) with the "Account Analytics →
 * Read" permission. The account is identified by R2_ACCOUNT_ID (same account).
 */

// Cloudflare Workers Free plan: 100,000 requests per UTC day.
const FREE_TIER_REQUESTS_PER_DAY = 100_000;

// The only Worker this project runs (serves R2 audio). Matches
// cloudflare/devotional-audio/wrangler.toml `name`.
const WORKER_SCRIPT_NAME = process.env.CF_WORKER_SCRIPT_NAME || 'devotional-audio';

const GRAPHQL_ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql';

export interface WorkerUsage {
  /** True once CLOUDFLARE_API_TOKEN + R2_ACCOUNT_ID are configured. */
  configured: boolean;
  scriptName: string;
  /** Requests served so far in the current UTC day. */
  requestsToday: number;
  /** Errored requests so far in the current UTC day. */
  errorsToday: number;
  /** Free-tier daily request ceiling. */
  dailyLimit: number;
  /** requestsToday as a percentage of the daily limit. */
  usagePct: number;
  /** ISO timestamp (UTC) of the start of the day this reflects. */
  dayStart: string;
  /** Human-readable reason when configured is false. */
  message?: string;
}

/** UTC midnight-to-now window for "today". */
function todayUtcRange(): { start: string; end: string; dayStart: string } {
  const now = new Date();
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
  );
  return {
    start: start.toISOString(),
    end: now.toISOString(),
    dayStart: start.toISOString(),
  };
}

/**
 * Fetch today's Workers request usage for the audio worker.
 *
 * Never throws for a missing token — returns { configured: false } so the
 * dashboard can render a graceful "not set up yet" state. Only throws on an
 * unexpected API/network failure when a token IS present.
 */
export async function getWorkerUsage(): Promise<WorkerUsage> {
  const accountId = process.env.R2_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;

  const { start, end, dayStart } = todayUtcRange();

  const base: WorkerUsage = {
    configured: false,
    scriptName: WORKER_SCRIPT_NAME,
    requestsToday: 0,
    errorsToday: 0,
    dailyLimit: FREE_TIER_REQUESTS_PER_DAY,
    usagePct: 0,
    dayStart,
  };

  if (!accountId || !apiToken) {
    const missing = [
      !accountId && 'R2_ACCOUNT_ID',
      !apiToken && 'CLOUDFLARE_API_TOKEN',
    ].filter(Boolean);
    return {
      ...base,
      message: `Set ${missing.join(' and ')} to enable Workers usage tracking.`,
    };
  }

  const query = `
    query WorkerUsage($accountTag: string!, $scriptName: string!, $start: Time!, $end: Time!) {
      viewer {
        accounts(filter: { accountTag: $accountTag }) {
          workersInvocationsAdaptive(
            limit: 1000
            filter: {
              scriptName: $scriptName
              datetime_geq: $start
              datetime_leq: $end
            }
          ) {
            sum {
              requests
              errors
            }
          }
        }
      }
    }
  `;

  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables: {
        accountTag: accountId,
        scriptName: WORKER_SCRIPT_NAME,
        start,
        end,
      },
    }),
    // Analytics changes slowly; a short cache avoids hammering the API on
    // repeated dashboard loads.
    next: { revalidate: 60 },
  });

  if (!res.ok) {
    throw new Error(
      `Cloudflare Analytics API returned ${res.status} ${res.statusText}`
    );
  }

  const json = await res.json();

  if (Array.isArray(json.errors) && json.errors.length > 0) {
    const msg = json.errors.map((e: any) => e.message).join('; ');
    throw new Error(`Cloudflare Analytics API error: ${msg}`);
  }

  const rows =
    json?.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive ?? [];

  let requestsToday = 0;
  let errorsToday = 0;
  for (const row of rows) {
    requestsToday += row?.sum?.requests ?? 0;
    errorsToday += row?.sum?.errors ?? 0;
  }

  return {
    ...base,
    configured: true,
    requestsToday,
    errorsToday,
    usagePct: (requestsToday / FREE_TIER_REQUESTS_PER_DAY) * 100,
    message: undefined,
  };
}
