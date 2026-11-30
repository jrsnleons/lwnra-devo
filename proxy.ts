import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyAdminToken } from "@/lib/auth";

// Runs only on the admin area (see `matcher`). Reader pages are pre-built and
// handle the emergency pause themselves (lib/readerPause.ts), so they never pay
// for a proxy invocation.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The login/logout endpoints must stay reachable WITHOUT a session — guarding
  // them would deadlock login (you'd need a session to obtain a session).
  if (pathname === "/admin-login" || pathname === "/api/admin/login" || pathname === "/api/admin/logout") {
    return NextResponse.next();
  }

  const sessionToken = request.cookies.get("admin_session")?.value;
  if (await verifyAdminToken(sessionToken)) {
    return NextResponse.next();
  }

  // Invalid or missing token. For API routes return 401 JSON; for pages redirect.
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const loginUrl = new URL("/admin-login", request.url);
  // Bring the admin back to the page they asked for after signing in.
  if (pathname !== "/admin") loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
  const response = NextResponse.redirect(loginUrl);
  response.cookies.delete("admin_session");
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*", "/preview", "/preview/:path*"],
};
