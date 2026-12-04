import { NextResponse } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/admin",
  "/manager",
  "/developer",
  "/projects",
  "/tasks",
  "/profile",
];

const AUTH_ROUTES = ["/login", "/register"];

export function proxy(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("teamflow_access_token")?.value;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthPage = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (isProtected && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && token) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/manager/:path*",
    "/developer/:path*",
    "/projects/:path*",
    "/tasks/:path*",
    "/profile/:path*",
    "/login",
    "/register",
  ],
};

