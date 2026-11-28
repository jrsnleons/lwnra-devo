// Checks a Facebook token with the Graph API before we store it. The scraper
// needs a Page token for the Living Word NRA page; a user token, an expired
// token or a token for another page all fail the nightly sync.
//
// Admins may paste either:
//   - a Page token for our page, which is saved as is, or
//   - a long-lived USER token, which we swap for the page's own token by
//     asking GET /{page-id}?fields=access_token. That works even when
//     /me/accounts comes back empty (pages owned by a Business portfolio).

export const FB_GRAPH_API_URL = 'https://graph.facebook.com/v25.0';
export const FB_PAGE_ID = '164421594332429';

type TokenInfo = { type: string | null; profileId: string | null; expiresAt: number | null };
type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export type FbTokenCheck = Result<{ expiresAt: number | null }>;
export type FbTokenResolve = Result<{ token: string; expiresAt: number | null; swappedFromUser: boolean }>;

type DebugTokenResponse = {
  data?: {
    is_valid?: boolean;
    type?: string;
    profile_id?: string;
    expires_at?: number;
    error?: { message?: string };
  };
  error?: { message?: string };
};

async function getJson<T>(url: string, fetchImpl: typeof fetch): Promise<Result<{ body: T }>> {
  try {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(10_000), cache: 'no-store' });
    return { ok: true, body: (await res.json()) as T };
  } catch (err) {
    return { ok: false, error: `Could not reach Facebook to check the token: ${(err as Error).message}` };
  }
}

async function inspectToken(token: string, fetchImpl: typeof fetch): Promise<Result<TokenInfo>> {
  // debug_token accepts the token being inspected as its own access token.
  const params = new URLSearchParams({ input_token: token, access_token: token });
  const res = await getJson<DebugTokenResponse>(`${FB_GRAPH_API_URL}/debug_token?${params}`, fetchImpl);
  if (!res.ok) return res;

  // Facebook's own wording, e.g. "Invalid OAuth 2.0 Access Token".
  if (res.body.error?.message) return { ok: false, error: `Facebook: ${res.body.error.message}` };
  const data = res.body.data;
  if (!data) return { ok: false, error: 'Facebook returned no token details.' };
  if (!data.is_valid) {
    return { ok: false, error: `Facebook: ${data.error?.message ?? 'This token is not valid.'}` };
  }
  return {
    ok: true,
    type: data.type ?? null,
    profileId: data.profile_id ?? null,
    // expires_at 0 means the token never expires.
    expiresAt: data.expires_at ? data.expires_at * 1000 : null,
  };
}

function checkPageInfo(info: TokenInfo): FbTokenCheck {
  if (info.type !== 'PAGE') {
    return {
      ok: false,
      error: `This is a ${info.type ?? 'unknown'} token, not a Page token.`,
    };
  }
  if (info.profileId && info.profileId !== FB_PAGE_ID) {
    return { ok: false, error: `This Page token is for page ${info.profileId}, not Living Word NRA (${FB_PAGE_ID}).` };
  }
  return { ok: true, expiresAt: info.expiresAt };
}

/** Accepts only a valid Page token for our page. */
export async function checkFacebookPageToken(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FbTokenCheck> {
  if (!token) return { ok: false, error: 'Paste a Facebook Page token.' };
  const info = await inspectToken(token, fetchImpl);
  return info.ok ? checkPageInfo(info) : info;
}

/**
 * Returns the Page token to store. A Page token is checked and kept; a
 * long-lived user token is exchanged for the page's token first.
 */
export async function resolveFacebookPageToken(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FbTokenResolve> {
  if (!token) return { ok: false, error: 'Paste a Facebook token.' };

  const info = await inspectToken(token, fetchImpl);
  if (!info.ok) return info;

  if (info.type !== 'USER') {
    const page = checkPageInfo(info);
    return page.ok ? { ok: true, token, expiresAt: page.expiresAt, swappedFromUser: false } : page;
  }

  // User token: ask the page for its own token.
  const params = new URLSearchParams({ fields: 'access_token', access_token: token });
  const res = await getJson<{ access_token?: string; error?: { message?: string } }>(
    `${FB_GRAPH_API_URL}/${FB_PAGE_ID}?${params}`,
    fetchImpl,
  );
  if (!res.ok) return res;
  if (res.body.error?.message) return { ok: false, error: `Facebook: ${res.body.error.message}` };
  if (!res.body.access_token) {
    return {
      ok: false,
      error:
        'Facebook did not return a Page token. Make sure this user manages Living Word NRA and granted pages_show_list and pages_read_engagement for it.',
    };
  }

  const pageToken = res.body.access_token;
  const pageInfo = await inspectToken(pageToken, fetchImpl);
  if (!pageInfo.ok) return pageInfo;
  const page = checkPageInfo(pageInfo);
  if (!page.ok) return page;

  // A Page token made from a short-lived user token dies within hours.
  if (page.expiresAt !== null) {
    return {
      ok: false,
      error:
        'That user token is short-lived, so its Page token would expire soon. Open it in the Access Token Debugger, choose Extend Access Token, and paste the extended one.',
    };
  }
  return { ok: true, token: pageToken, expiresAt: null, swappedFromUser: true };
}
