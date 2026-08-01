import "server-only";

import { cache } from "react";

import { auth } from "#@/lib/auth";
import type { Session } from "next-auth";

/**
 * Data-Access-Layer (DAL) pattern per Next's own auth guide
 * (`02-guides/authentication.md`): the real enforcement layer, as opposed to
 * `src/proxy.ts`'s optimistic-only cookie-presence checks. Call these from
 * route handlers / Server Components, never rely on proxy alone.
 *
 * Wrapped in React's `cache()` so multiple calls within the same request
 * (e.g. a route handler calling `requireOwner()`, which itself calls
 * `requireSession()`) don't redundantly re-decode the session.
 */
const getVerifiedSession = cache(async (): Promise<Session | null> => {
  return auth();
});

/**
 * Ergonomic "throw a Response-shaped result" pattern: callers do
 *
 * ```ts
 * const result = await requireSession();
 * if (result instanceof Response) return result;
 * const { session } = result;
 * ```
 *
 * A 401 `Response` if there's no valid session, otherwise the session.
 */
export async function requireSession(): Promise<
  { session: Session } | Response
> {
  const session = await getVerifiedSession();

  if (!session?.user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 },
    );
  }

  return { session };
}

/**
 * Builds on `requireSession()` — additionally requires `role === "OWNER"`.
 * Returns a 403 `Response` for an authenticated non-owner, or a 401 for no
 * session at all (via `requireSession()`).
 */
export async function requireOwner(): Promise<
  { session: Session } | Response
> {
  const result = await requireSession();

  if (result instanceof Response) {
    return result;
  }

  if (result.session.user.role !== "OWNER") {
    return Response.json(
      { error: "Forbidden" },
      { status: 403 },
    );
  }

  return result;
}
