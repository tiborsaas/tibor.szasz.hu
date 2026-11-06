import { NextRequest, NextResponse } from "next/server";
import { CMS_COOKIE_NAME, verifySessionToken } from "./lib/auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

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
  matcher: ["/cms/:path*", "/api/cms/:path*"],
};
