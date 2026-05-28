import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { password } = await request.json();

    // Check against your hidden environment variable password
    if (password !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ success: false, error: "Incorrect system password" }, { status: 401 });
    }

    // Password matches! Generate a response
    const response = NextResponse.json({ success: true });

    // Set a secure, HTTP-only session cookie that lasts for 7 days
    response.cookies.set("admin_session", "authenticated_token_confirmed", {
      httpOnly: true, // Prevents cross-site scripting (XSS) attacks from reading the cookie
      secure: process.env.NODE_ENV === "production", // Forces HTTPS usage in production
      sameSite: "strict", // Prevents cross-site request forgery (CSRF)
      maxAge: 60 * 60 * 24 * 7, // 7 days expiration window
      path: "/", // Cookie is accessible across the entire site pathing
    });

    return response;
  } catch (error) {
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
