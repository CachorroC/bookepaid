import { randomBytes, createHash } from 'node:crypto';

import { z } from 'zod';

import { requireOwner, requireSession } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour, matching password-reset/request

const inviteSchema = z.object( {
  name: z.string()
    .trim()
    .min(
      1, 'Name is required.' 
    ),
  email: z.email( {
    error: 'Please enter a valid email address.' 
  } )
    .trim(),
} );

function hashToken( rawToken: string ): string {
  return createHash( 'sha256' )
    .update( rawToken )
    .digest( 'hex' );
}

/**
 * Team list — ports `models.py`'s `Owner.manage_users()` (list users by
 * business), which existed in the Python backend but had no UI wired up to
 * it. Visible to both roles (the Settings screen itself decides what to
 * render; both roles seeing who has access is reasonable and not
 * restricted anywhere in `backend/`).
 */
export async function GET() {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const users = await prisma.user.findMany( {
    where: {
      businessId: session.user.businessId 
    },
    select: {
      id   : true,
      name : true,
      email: true,
      role : true 
    },
    orderBy: {
      createdAt: 'asc' 
    },
  } );

  return Response.json( {
    users 
  } );
}

/**
 * Invite a manager — `backend/` never had an invite UI at all (only a
 * direct `User.create(name, email, password, role, business_id)` call with
 * a caller-supplied plaintext password, `models.py:65-76`, used solely by
 * signup). This route designs the flow fresh: owner-only, always creates a
 * `MANAGER` (matching the design prototype's "Invite a manager" modal —
 * there's no "invite another owner" affordance anywhere), no password set
 * by the owner — reuses S2's `PasswordResetToken` mechanism so the new
 * manager sets their own password via the existing reset-token flow,
 * exactly like `password-reset/request` does, including the same
 * temporary-stand-in-for-email disclosure.
 */
export async function POST( request: Request ) {
  const result = await requireOwner();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        error: 'Invalid JSON body.' 
      }, {
        status: 400 
      } 
    );
  }

  const parsed = inviteSchema.safeParse( body );

  if ( !parsed.success ) {
    return Response.json(
      {
        error : 'Validation failed.',
        issues: z.treeifyError( parsed.error ) 
      },
      {
        status: 400 
      },
    );
  }

  const {
    name, email 
  } = parsed.data;

  const existingUser = await prisma.user.findUnique( {
    where: {
      email 
    } 
  } );

  if ( existingUser ) {
    return Response.json(
      {
        error: 'A user with this email already exists.' 
      },
      {
        status: 409 
      },
    );
  }

  const rawToken = randomBytes( 32 )
    .toString( 'hex' );
  const tokenHash = hashToken( rawToken );
  const expiresAt = new Date( Date.now() + RESET_TOKEN_TTL_MS );

  const user = await prisma.$transaction( async ( tx ) => {
    const created = await tx.user.create( {
      data: {
        name,
        email,
        role             : 'MANAGER',
        businessId       : session.user.businessId,
        mustResetPassword: true,
      },
    } );

    await tx.passwordResetToken.create( {
      data: {
        userId: created.id,
        tokenHash,
        expiresAt 
      },
    } );

    return created;
  } );

  // TEMPORARY STAND-IN FOR REAL EMAIL DELIVERY — see
  // `password-reset/request/route.ts`'s identical note. The raw token is
  // returned directly in the response so the invite flow is testable
  // end-to-end; replace with real email delivery before shipping.
  return Response.json(
    {
      user: {
        id   : user.id,
        name : user.name,
        email: user.email,
        role : user.role 
      },
      setPasswordToken: rawToken,
    },
    {
      status: 201 
    },
  );
}
