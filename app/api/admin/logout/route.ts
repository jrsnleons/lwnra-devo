import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  // Create response
  const response = NextResponse.json({ success: true });

  // Expire the cookie immediately
  response.cookies.set("admin_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    expires: new Date(0), // Set to the past
    path: "/",
  });

  return response;
}
