import { requireSession } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * "Plate Cost Trend" — ports `app.py:182-222`: historical `plate_history`
 * snapshots (populated by the invoice-confirm route's cost-snapshot side
 * effect, S6) for one plate, plotted as cost vs date. This reads stored
 * snapshots only — it does NOT recompute live cost (that's `/api/plates/[id]`,
 * S7's plate editor). The design prototype places this chart inside the
 * Plate Editor screen (a single already-selected plate) rather than the
 * Python app's dashboard-level plate-selector dropdown — since the editor
 * already scopes to one plate, no selector is needed here; this route is
 * plate-scoped rather than dashboard-scoped to match that.
 *
 * The owner-only selling-price reference line/shading (`app.py:203-222`) is
 * rendered client-side only for owners, same convention as the rest of the
 * plate editor — `sellingPrice` is still returned regardless of role here.
 */
export async function GET(
  _request: Request,
  {
    params 
  }: { params: Promise<{ id: string }> },
) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    id 
  } = await params;

  const plate = await prisma.plate.findUnique( {
    where: {
      id 
    } 
  } );

  if ( !plate || plate.businessId !== session.user.businessId ) {
    return Response.json(
      {
        error: 'Plate not found.' 
      }, {
        status: 404 
      } 
    );
  }

  const history = await prisma.plateHistory.findMany( {
    where: {
      plateId: plate.id 
    },
    select: {
      date: true,
      cost: true 
    },
    orderBy: {
      date: 'asc' 
    },
  } );

  return Response.json( {
    sellingPrice: Number( plate.sellingPrice ),
    points      : history.map( ( row ) => {
      return {
        date: row.date.toISOString()
          .slice(
            0, 10 
          ),
        cost: Number( row.cost ),
      };
    } ),
  } );
}
