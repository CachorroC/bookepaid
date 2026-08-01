import { requireOwner } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * Deletes every plate (and their ingredients) for the business — ports
 * `app.py`'s "Reset All Menu Templates" (owner-only, `app.py:531-540`).
 * The Python app has no confirmation step server-side either (a single
 * click deletes everything immediately) — the client is expected to
 * confirm before calling this, same as the Python UI's button click is
 * the only gate.
 */
export async function POST() {
  const result = await requireOwner();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    businessId
  } = session.user;

  const {
    count 
  } = await prisma.$transaction( async ( tx ) => {
    await tx.ingredient.deleteMany( {
      where: {
        plate: {
          businessId 
        } 
      },
    } );

    return tx.plate.deleteMany( {
      where: {
        businessId 
      } 
    } );
  } );

  return Response.json( {
    deletedCount: count 
  } );
}
