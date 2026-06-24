import { NextRequest, NextResponse } from "next/server";
import { jwtVerify, SignJWT } from "jose";

/**
 * Resolve the JWT signing secret.
 *
 * Security: the signing key is intentionally SEPARATE from ADMIN_PASSWORD so
 * that knowledge of the password does not grant the ability to forge sessions,
 * and vice versa. We fail closed — if JWT_SECRET is missing we throw rather than
 * fall back to a hardcoded/derivable value.
 *
 * Generate one with: openssl rand -hex 32
 */
function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET is not set (or too short). Set a 32+ byte random secret in the environment."
    );
  }
  return new TextEncoder().encode(secret);
}

const SESSION_COOKIE = "admin_session";

/** Sign a new admin session token (7 day expiry). */
export async function createAdminSession(): Promise<string> {
  return new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

/** Verify a raw token string. Returns true only for a valid, unexpired admin token. */
export async function verifyAdminToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, getSecret());
    return true;
  } catch {
    return false;
  }
}

/**
 * Route-handler guard. Returns `null` when the request carries a valid admin
 * session, or a ready-to-return 401 JSON response when it does not.
 *
 *   const denied = await requireAdmin(request);
 *   if (denied) return denied;
 */
export async function requireAdmin(request: NextRequest): Promise<NextResponse | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!(await verifyAdminToken(token))) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export { SESSION_COOKIE };
