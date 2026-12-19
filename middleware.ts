import { NextRequest, NextResponse } from "next/server";
import { CMS_COOKIE_NAME, verifySessionToken } from "./lib/auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Serve static sub-apps under /experiments/<name>/... like a standard static file server:
  // directory URLs get a trailing slash so relative asset/navigation paths work natively,
  // while /experiments itself is served by the Next.js Experiments listing page.
  if (pathname.startsWith("/experiments/") && pathname !== "/experiments/") {
    if (/\/[^/]+\.[^/]+\/$/.test(pathname)) {
      const url = new URL(request.url);
      url.pathname = pathname.slice(0, -1);
      return NextResponse.redirect(url, 308);
    }
    if (!pathname.endsWith("/") && !/\/[^/]+\.[^/]+$/.test(pathname)) {
      const url = new URL(request.url);
      url.pathname = `${pathname}/`;
      return NextResponse.redirect(url, 308);
    }
    return NextResponse.next();
  }

  // Keep Next.js's default slashless canonical URLs for the rest of the site.
  if (pathname !== "/" && pathname.endsWith("/")) {
    const url = new URL(request.url);
    url.pathname = pathname.slice(0, -1);
    return NextResponse.redirect(url, 308);
  }

  const isCmsPage = pathname.startsWith("/cms");
  const isCmsApi = pathname.startsWith("/api/cms");

  if (!isCmsPage && !isCmsApi) {
    return NextResponse.next();
  }

  // Allow login and auth endpoints without prior session
  if (pathname === "/cms/login" || pathname === "/api/cms/auth") {
    return NextResponse.next();
  }

  const token = request.cookies.get(CMS_COOKIE_NAME)?.value;
  const isAuthenticated = await verifySessionToken(token);

  if (!isAuthenticated) {
    if (isCmsApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const loginUrl = new URL("/cms/login", request.url);
    if (pathname !== "/cms") {
      loginUrl.searchParams.set("from", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // If already authenticated and visiting /cms/login, redirect to /cms
  if (pathname === "/cms/login") {
    return NextResponse.redirect(new URL("/cms", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
