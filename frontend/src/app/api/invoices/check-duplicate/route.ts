import { z } from 'zod';

import { requireSession } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const checkDuplicateSchema = z.object( {
  invoiceNumber: z.string(),
  supplier     : z.string(),
} );

/**
 * Ports `backend/data.py`'s `is_duplicate_invoice` exactly: skipped
 * entirely (never a duplicate) if either field is the literal "UNKNOWN"
 * sentinel Gemini returns when it can't find a value, otherwise a
 * case-insensitive *exact* match on both fields, scoped to the caller's
 * business. Not fuzzy matching — that's only used for plate-cost
 * ingredient matching elsewhere.
 */
export async function POST( request: Request ) {
  const result = await requireSession();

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

  const parsed = checkDuplicateSchema.safeParse( body );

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
    invoiceNumber, supplier 
  } = parsed.data;

  if ( invoiceNumber === 'UNKNOWN' || supplier === 'UNKNOWN' ) {
    return Response.json( {
      isDuplicate: false 
    } );
  }

  const existing = await prisma.invoice.findFirst( {
    where: {
      businessId   : session.user.businessId,
      invoiceNumber: {
        equals: invoiceNumber,
        mode  : 'insensitive' 
      },
      supplier: {
        equals: supplier,
        mode  : 'insensitive' 
      },
    },
    select: {
      id: true 
    },
  } );

  return Response.json( {
    isDuplicate: existing !== null 
  } );
}
