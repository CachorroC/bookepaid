import { requireOwner } from '#@/lib/auth-guards';
import { Prisma } from '#@/generated/prisma/client';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * Removes a user from the business. Owner-only. `backend/` never had a
 * "remove user" method or UI at all — designed fresh here. Matches the
 * design prototype's Team table, which never renders a delete action for
 * `role === "Owner"` rows — enforced server-side too, not just hidden in
 * the UI: every business currently has exactly one owner (signup creates
 * it, invites only ever create managers), so removing an owner via this
 * endpoint is never allowed, not even by that owner themselves.
 */
export async function DELETE(
  _request: Request,
  {
    params 
  }: { params: Promise<{ id: string }> },
) {
  const result = await requireOwner();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    id 
  } = await params;

  const user = await prisma.user.findUnique( {
    where: {
      id 
    } 
  } );

  if ( !user || user.businessId !== session.user.businessId ) {
    return Response.json(
      {
        error: 'User not found.' 
      }, {
        status: 404 
      } 
    );
  }

  if ( user.role === 'OWNER' ) {
    return Response.json(
      {
        error: 'The business owner can\'t be removed.' 
      },
      {
        status: 403 
      },
    );
  }

  try {
    await prisma.$transaction( [
      prisma.passwordResetToken.deleteMany( {
        where: {
          userId: user.id 
        } 
      } ),
      prisma.user.delete( {
        where: {
          id: user.id 
        } 
      } ),
    ] );
  } catch ( error ) {
    // A manager who has created invoice jobs (InvoiceJob.createdById) can't
    // be deleted — no cascade/reassignment is defined for that FK, and
    // silently orphaning job-creation history isn't the right default.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError
      && error.code === 'P2003'
    ) {
      return Response.json(
        {
          error:
            'This user can\'t be removed because they\'ve uploaded invoices. Their history needs to stay linked.',
        },
        {
          status: 409 
        },
      );
    }

    throw error;
  }

  return Response.json( {
    ok: true 
  } );
}
