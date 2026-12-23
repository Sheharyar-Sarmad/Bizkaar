import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const ADMIN_DASHBOARD_PATH = "/admin/dashboard";
const ADMIN_SESSION_ENDPOINT = "/api/v1/admin/auth/session";
const ADMIN_SIGN_IN_PATH = "/admin/sign-in";

function isAdminDashboardPath(pathname: string): boolean {
  return (
    pathname === ADMIN_DASHBOARD_PATH ||
    pathname.startsWith(`${ADMIN_DASHBOARD_PATH}/`)
  );
}

export default clerkMiddleware(
  async (_auth, request) => {
    const { pathname } = request.nextUrl;

    // Only protect the admin dashboard and its nested routes.
    if (!isAdminDashboardPath(pathname)) {
      return NextResponse.next();
    }

    try {
      // Validate the actual Bizkaar session.
      // Do not trust the cookie's mere presence.
      const sessionResponse = await fetch(
        new URL(ADMIN_SESSION_ENDPOINT, request.url),
        {
          method: "GET",
          headers: {
            cookie: request.headers.get("cookie") ?? "",
          },
          cache: "no-store",
          redirect: "manual",
        },
      );

      if (sessionResponse.status === 200) {
        return NextResponse.next();
      }

      if (sessionResponse.status === 401) {
        const signInUrl = new URL(
          ADMIN_SIGN_IN_PATH,
          request.url,
        );

        signInUrl.searchParams.set(
          "redirect_url",
          `${pathname}${request.nextUrl.search}`,
        );

        return NextResponse.redirect(signInUrl);
      }

      // Fail closed if the authentication service returns
      // an unexpected response.
      return new NextResponse(
        "Unable to verify your admin session. Please try again.",
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    } catch {
      // Never grant dashboard access when session validation
      // cannot be completed.
      return new NextResponse(
        "Admin authentication service is temporarily unavailable.",
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    }
  },
  {
    contentSecurityPolicy: {},
  },
);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};