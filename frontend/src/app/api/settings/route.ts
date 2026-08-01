import { z } from 'zod';

import { requireOwner, requireSession } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const updateSettingsSchema = z.object( {
  name: z.string()
    .trim()
    .min(
      1, 'Business name is required.' 
    ),
  type: z.string()
    .trim()
    .min(
      1, 'Restaurant type is required.' 
    ),
  currency: z.string()
    .trim()
    .min( 1 ),
  gstRegistered : z.boolean(),
  /** Percentage, e.g. 10 for 10% — converted to a 0-1 fraction for storage. */
  gstRatePercent: z.number()
    .min( 0 )
    .max( 100 ),
} );

/**
 * Business profile — ports `businesses.name`/`type` (the only 2 columns
 * `backend/` actually persists, `models.py:14-19`) plus the new
 * currency/GST fields added this stage (never persisted in `backend/` at
 * all — see the `Business` model's schema comment). Visible to both roles;
 * only `PATCH` is owner-gated (the design prototype's onboarding invite
 * screen explicitly says "exports and user management stay owner-only",
 * and business profile editing is the same class of owner-only action).
 */
export async function GET() {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const business = await prisma.business.findUniqueOrThrow( {
    where: {
      id: session.user.businessId 
    },
  } );

  return Response.json( {
    name          : business.name,
    type          : business.type,
    currency      : business.currency,
    gstRegistered : business.gstRegistered,
    gstRatePercent: Number( business.gstRate ) * 100,
  } );
}

export async function PATCH( request: Request ) {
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

  const parsed = updateSettingsSchema.safeParse( body );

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

  await prisma.business.update( {
    where: {
      id: session.user.businessId 
    },
    data: {
      name         : parsed.data.name,
      type         : parsed.data.type,
      currency     : parsed.data.currency,
      gstRegistered: parsed.data.gstRegistered,
      gstRate      : parsed.data.gstRatePercent / 100,
    },
  } );

  return Response.json( {
    ok: true 
  } );
}
