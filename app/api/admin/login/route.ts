import { NextRequest, NextResponse } from "next/server";
import { createAdminSession, SESSION_COOKIE } from "@/lib/auth";

// Best-effort in-memory rate limiting. This is per-instance (serverless
// instances are ephemeral and not shared across regions), so it is a speed
// bump against brute force rather than a hard guarantee. For strong limits,
// back this with Vercel KV / Upstash. Keyed by client IP.
const WINDOW_MS = 60_000; // 1 minute
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now > entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { success: false, error: "Too many attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const { password } = await request.json();

    const expected = process.env.ADMIN_PASSWORD;
    if (!expected) {
      // Fail closed: never allow login when the password is unconfigured.
      console.error("Admin login attempted but ADMIN_PASSWORD is not set.");
      return NextResponse.json(
        { success: false, error: "Server is not configured for admin login." },
        { status: 500 }
      );
    }

    if (password !== expected) {
      // Small constant delay to blunt rapid online guessing.
      await new Promise((r) => setTimeout(r, 400));
      return NextResponse.json({ success: false, error: "Incorrect system password" }, { status: 401 });
    }

    const token = await createAdminSession();
    const response = NextResponse.json({ success: true });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
