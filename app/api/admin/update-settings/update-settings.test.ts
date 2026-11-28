import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// The route must check a Facebook token with debug_token before saving it.
// Prisma, admin auth and fetch are mocked: no DB or network calls happen.

const upsert = vi.fn();
vi.mock("@/lib/db", () => ({ prisma: { systemMeta: { upsert: (...a: unknown[]) => upsert(...a) } } }));
vi.mock("@/lib/auth", () => ({ requireAdmin: vi.fn(async () => null) }));

const { POST } = await import("./route");

const FAKE_TOKEN = "EAAtest-not-a-real-token";

function saveToken(fbAccessToken: string): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/admin/update-settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fbAccessToken }),
    }),
  );
}

function mockFacebook(body: unknown) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function mockFacebookSequence(bodies: unknown[]) {
  const queue = [...bodies];
  const fetchMock = vi.fn<typeof fetch>(async () =>
    new Response(JSON.stringify(queue.shift() ?? {}), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const savedKeys = () => upsert.mock.calls.map(([arg]) => (arg as { where: { key: string } }).where.key);

describe("POST /api/admin/update-settings with fbAccessToken", () => {
  beforeEach(() => upsert.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("saves a valid Page token for our page and sets FB_TOKEN_STATUS to ACTIVE", async () => {
    const fetchMock = mockFacebook({
      data: { is_valid: true, type: "PAGE", profile_id: "164421594332429", expires_at: 0 },
    });

    const res = await saveToken(`  ${FAKE_TOKEN}\n`);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ success: true, swappedFromUser: false });
    expect(String(fetchMock.mock.calls[0][0])).toContain("/debug_token?");
    expect(savedKeys()).toEqual(["FB_ACCESS_TOKEN", "FB_TOKEN_CREATED_AT", "FB_TOKEN_EXPIRES_AT", "FB_TOKEN_STATUS"]);
    expect(upsert.mock.calls[0][0].update.value).toBe(FAKE_TOKEN); // trimmed
    expect(upsert.mock.calls[2][0].update.value).toBe("never");
    expect(upsert.mock.calls[3][0].update.value).toBe("ACTIVE");
  });

  it("records the real expiry date of a Page token that does expire", async () => {
    mockFacebook({ data: { is_valid: true, type: "PAGE", profile_id: "164421594332429", expires_at: 1801000000 } });

    const res = await saveToken(FAKE_TOKEN);

    expect(res.status).toBe(200);
    expect(upsert.mock.calls[2][0].where.key).toBe("FB_TOKEN_EXPIRES_AT");
    expect(upsert.mock.calls[2][0].update.value).toBe(new Date(1801000000 * 1000).toISOString());
  });

  it("rejects an invalid token with Facebook's own error and saves nothing", async () => {
    mockFacebook({ error: { message: "Invalid OAuth 2.0 Access Token", code: 190 } });

    const res = await saveToken(FAKE_TOKEN);

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({
      success: false,
      error: "Facebook: Invalid OAuth 2.0 Access Token",
    });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("rejects an expired token with Facebook's message", async () => {
    mockFacebook({
      data: { is_valid: false, type: "PAGE", error: { message: "Session has expired on Thursday, 26-Nov-26 14:13:04 PST." } },
    });

    const res = await saveToken(FAKE_TOKEN);

    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("Session has expired");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("swaps a long-lived USER token for the page's own never-expiring token", async () => {
    const fetchMock = mockFacebookSequence([
      { data: { is_valid: true, type: "USER", expires_at: 1801000000 } },
      { access_token: "EAApage-from-user", id: "164421594332429" },
      { data: { is_valid: true, type: "PAGE", profile_id: "164421594332429", expires_at: 0 } },
    ]);

    const res = await saveToken(FAKE_TOKEN);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ success: true, swappedFromUser: true });
    expect(String(fetchMock.mock.calls[1][0])).toContain("/164421594332429?fields=access_token");
    expect(upsert.mock.calls[0][0].update.value).toBe("EAApage-from-user");
    expect(upsert.mock.calls[2][0].update.value).toBe("never");
    expect(upsert.mock.calls[3][0].update.value).toBe("ACTIVE");
  });

  it("rejects a short-lived USER token whose Page token would expire", async () => {
    mockFacebookSequence([
      { data: { is_valid: true, type: "USER", expires_at: 1801000000 } },
      { access_token: "EAApage-short", id: "164421594332429" },
      { data: { is_valid: true, type: "PAGE", profile_id: "164421594332429", expires_at: 1801000000 } },
    ]);

    const res = await saveToken(FAKE_TOKEN);

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Extend Access Token/);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("passes on Facebook's error when the user cannot get the Page token", async () => {
    mockFacebookSequence([
      { data: { is_valid: true, type: "USER", expires_at: 0 } },
      { error: { message: "(#100) Missing permissions" } },
    ]);

    const res = await saveToken(FAKE_TOKEN);

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Facebook: (#100) Missing permissions");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("rejects a Page token for a different page", async () => {
    mockFacebook({ data: { is_valid: true, type: "PAGE", profile_id: "999" } });

    const res = await saveToken(FAKE_TOKEN);

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/page 999/);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("rejects an empty token without calling Facebook", async () => {
    const fetchMock = mockFacebook({});

    const res = await saveToken("   ");

    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });
});
