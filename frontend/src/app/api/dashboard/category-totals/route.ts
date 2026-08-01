import { requireSession } from '#@/lib/auth-guards';
import { LINE_ITEM_CATEGORIES, PRISMA_TO_CATEGORY } from '#@/lib/line-item-category';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * "Spend distribution by cost center" — ports `app.py:143-167`'s per-category
 * metric row + pie chart: `df.groupby("category")["total"].sum()`, restricted
 * to categories actually present (`existing_categories`). Ordered by the
 * canonical category order, not by size, matching the Python app's fixed
 * `CATEGORIES` list iteration order.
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
      businessId: session.user.businessId 
    },
    select: {
      category: true,
      total   : true 
    },
  } );

  const totalsByCategory = new Map<string, number>();

  for ( const item of lineItems ) {
    const category = PRISMA_TO_CATEGORY[ item.category ];
    totalsByCategory.set(
      category,
      ( totalsByCategory.get( category ) ?? 0 ) + Number( item.total ),
    );
  }

  const categories = LINE_ITEM_CATEGORIES.filter( ( category ) => {
    return totalsByCategory.has( category );
  }, )
    .map( ( category ) => {
      return {
        category,
        total: totalsByCategory.get( category ) ?? 0,
      };
    } );

  return Response.json( {
    categories 
  } );
}
