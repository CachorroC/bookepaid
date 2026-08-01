import { requireSession } from '#@/lib/auth-guards';
import { CATEGORY_TO_PRISMA } from '#@/lib/line-item-category';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * "Raw COGS trend" — ports `app.py:225-238` exactly: COGS-only line items,
 * `groupby("date")["total"].sum()`. Per-day sum, NOT cumulative, despite the
 * design prototype's subtitle ("Cumulative COGS as invoices accumulate") —
 * the real Python behavior is the source of truth for the calculation.
 */
export async function GET() {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const lineItems = await prisma.lineItem.findMany( {
    where: {
      businessId: session.user.businessId,
      category  : CATEGORY_TO_PRISMA.COGS,
    },
    select: {
      date : true,
      total: true 
    },
  } );

  const totalsByDate = new Map<string, number>();

  for ( const item of lineItems ) {
    const dateKey = item.date.toISOString()
      .slice(
        0, 10 
      );
    totalsByDate.set(
      dateKey, ( totalsByDate.get( dateKey ) ?? 0 ) + Number( item.total ) 
    );
  }

  const points = Array.from( totalsByDate.entries() )
    .map( ( [
      date,
      total
    ] ) => {
      return {
        date,
        total 
      };
    } )
    .sort( (
      a, b 
    ) => {
      return a.date.localeCompare( b.date );
    } );

  return Response.json( {
    points 
  } );
}
