import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import { SESSION_COOKIE } from "@/lib/auth";

// Integration test for the admin login route. This guards the deadlock class of
// bug that bit us twice (the proxy.ts guard locking out its own login route):
// build/lint cannot catch "correct password no longer returns a session", a
// test can. See HANDOFF.md backlog item #2.

const VALID_PASSWORD = "correct-horse-battery-staple";
// 64-char hex, satisfies getSecret()'s length check. Test-only, not a real key.
const TEST_JWT_SECRET =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

// Build a POST request to the login route. Each test passes a distinct IP so the
// per-IP, module-level rate limiter in route.ts doesn't leak state between cases.
function loginRequest(password: unknown, ip: string): NextRequest {
  return new NextRequest("http://localhost/api/admin/login", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify({ password }),
  });
}

describe("POST /api/admin/login", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.ADMIN_PASSWORD = VALID_PASSWORD;
  });

  afterEach(() => {
    delete process.env.ADMIN_PASSWORD;
  });

  it("returns 200 and sets an admin_session cookie for the correct password", async () => {
    const res = await POST(loginRequest(VALID_PASSWORD, "10.0.0.1"));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ success: true });

    const cookie = res.cookies.get(SESSION_COOKIE);
    expect(cookie?.value).toBeTruthy();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("strict");
    // Mirror the Set-Cookie header check the browser relies on.
    expect(res.headers.get("set-cookie")).toContain(`${SESSION_COOKIE}=`);
  });

  it("returns 401 without a session cookie for an incorrect password", async () => {
    const res = await POST(loginRequest("wrong-password", "10.0.0.2"));

    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toMatchObject({ success: false });
    expect(res.cookies.get(SESSION_COOKIE)).toBeUndefined();
  });

  it("fails closed with 500 when ADMIN_PASSWORD is unset", async () => {
    delete process.env.ADMIN_PASSWORD;

    const res = await POST(loginRequest(VALID_PASSWORD, "10.0.0.3"));

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({ success: false });
    expect(res.cookies.get(SESSION_COOKIE)).toBeUndefined();
  });

  it("rate-limits a single IP after too many attempts (429)", async () => {
    const ip = "10.0.0.4";
    // MAX_ATTEMPTS = 5 within the window; the 6th from the same IP is blocked.
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await POST(loginRequest("wrong-password", ip));
      statuses.push(res.status);
    }

    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(statuses[5]).toBe(429);
  });
});
