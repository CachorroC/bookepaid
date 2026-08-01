import { z } from 'zod';

import { requireSession } from '#@/lib/auth-guards';
import { CATEGORY_TO_PRISMA, LINE_ITEM_CATEGORIES } from '#@/lib/line-item-category';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const querySchema = z.object( {
  category: z.enum( LINE_ITEM_CATEGORIES ),
} );

/**
 * "Granular item breakdown" — ports `app.py:169-180`'s category-filtered bar
 * chart exactly: raw (non-aggregated) line-item rows for the selected
 * category, `x=description, y=total`. Deliberately NOT summed by
 * description — the Python app plots duplicate descriptions as separate
 * bars, and this keeps that same (slightly odd but faithfully ported)
 * behavior rather than "improving" it unasked.
 */
export async function GET( request: Request ) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    searchParams 
  } = new URL( request.url );
  const parsed = querySchema.safeParse( {
    category: searchParams.get( 'category' ),
  } );

  if ( !parsed.success ) {
    return Response.json(
      {
        error: 'A valid category query param is required.' 
      },
      {
        status: 400 
      },
    );
  }

  const lineItems = await prisma.lineItem.findMany( {
    where: {
      businessId: session.user.businessId,
      category  : CATEGORY_TO_PRISMA[ parsed.data.category ],
    },
    select: {
      description: true,
      total      : true 
    },
    orderBy: {
      total: 'desc' 
    },
  } );

  return Response.json( {
    items: lineItems.map( ( item ) => {
      return {
        description: item.description,
        total      : Number( item.total ),
      };
    } ),
  } );
}
