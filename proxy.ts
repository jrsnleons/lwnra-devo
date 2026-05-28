import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// 🔄 Changed function signature name from middleware to proxy
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Catch any browser attempts to access our administrative interfaces
  if (pathname.startsWith("/admin")) {
    const sessionToken = request.cookies.get("admin_session")?.value;

    // If the secure cookie is missing, intercept and redirect to our custom login sheet
    if (!sessionToken || sessionToken !== "authenticated_token_confirmed") {
      const loginUrl = new URL("/admin-login", request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

// The matcher configuration remains exactly the same
export const config = {
  matcher: ["/admin/:path*"],
};
