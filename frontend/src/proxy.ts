import { NextResponse } from "next/server";

import { auth } from "#@/lib/auth";

/**
 * Optimistic-only auth redirect logic (Next's own auth guide: proxy runs on
 * every request/prefetch, so only read the session — no DB calls here).
 * Real enforcement (including role gating) lives in
 * `src/lib/auth-guards.ts`'s `requireSession()`/`requireOwner()`, called
 * from route handlers/Server Components.
 *
 * `auth((req) => { ... })` is NextAuth v5's documented proxy-compatible
 * wrapper — it decodes the JWT session cookie (no DB round-trip) and
 * exposes it as `req.auth`. Proxy is unconditionally Node.js-only in this
 * Next.js version (the `runtime` config option isn't available in proxy.ts
 * and throws if set), which is compatible with NextAuth v5's JWT strategy.
 */

// Routes that require an authenticated session. Everything else (landing
// page, `/login`, `/signup`, password-reset flow) is public.
const PROTECTED_PATH_PREFIXES = [
  "/dashboard",
  "/invoices",
  "/plates",
  "/onboarding",
  "/settings",
];

// Routes an already-authenticated user shouldn't see again.
const AUTH_ONLY_PATHS = ["/login", "/signup"];

export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;
  const isAuthenticated = Boolean(req.auth);

  const isProtectedRoute = PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isAuthOnlyRoute = AUTH_ONLY_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  if (isProtectedRoute && !isAuthenticated) {
    const loginUrl = new URL("/login", req.nextUrl);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthOnlyRoute && isAuthenticated) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api (route handlers do their own auth via auth-guards.ts)
     * - _next/static, _next/image (static assets)
     * - favicon.ico and other metadata files
     */
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
