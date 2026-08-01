import { requireSession } from "#@/lib/auth-guards";
import { prisma } from "#@/lib/prisma";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — Node.js is the only
// runtime available under Cache Components, so no export is needed here
// (see `src/app/api/auth/[...nextauth]/route.ts` for the full explanation).

/**
 * Whether the caller's business already has plates — the onboarding screen
 * uses this to decide whether to skip straight to `/dashboard`.
 */
export async function GET() {
  const result = await requireSession();
  if (result instanceof Response) return result;
  const { session } = result;

  const count = await prisma.plate.count({
    where: { businessId: session.user.businessId },
  });

  return Response.json({ hasPlates: count > 0 });
}
