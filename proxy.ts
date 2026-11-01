import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyAdminToken } from "@/lib/auth";
import { DEFAULT_MESSAGE, renderMaintenanceHtml, showsMaintenancePage } from "@/lib/maintenanceMode";
import { getMaintenance } from "@/lib/services/siteStatus";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The emergency pause. Reads R2 / the environment, never the database. A signed-in
  // admin gets through so they can check the site and turn the pause off.
  if (showsMaintenancePage(pathname)) {
    const pause = await getMaintenance();
    if (pause.on && !(await verifyAdminToken(request.cookies.get("admin_session")?.value))) {
      return new NextResponse(renderMaintenanceHtml(pause.message || DEFAULT_MESSAGE), {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "3600", "Cache-Control": "no-store" },
      });
    }
  }

  const isAdminPage = pathname.startsWith("/admin") && pathname !== "/admin-login";
  // The login/logout endpoints must stay reachable WITHOUT a session — guarding
  // them would deadlock login (you'd need a session to obtain a session).
  const isAdminApi =
    pathname.startsWith("/api/admin") &&
    pathname !== "/api/admin/login" &&
    pathname !== "/api/admin/logout";

  if (isAdminPage || isAdminApi) {
    const sessionToken = request.cookies.get("admin_session")?.value;

    if (await verifyAdminToken(sessionToken)) {
      return NextResponse.next();
    }

    // Invalid or missing token. For API routes return 401 JSON; for pages redirect.
    if (isAdminApi) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/admin-login", request.url);
    // Bring the admin back to the page they asked for after signing in.
    if (pathname !== "/admin") loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete("admin_session");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
