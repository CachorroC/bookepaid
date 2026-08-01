import { requireSession } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * Business-scoped invoice list — used by both the upload screen's "Recent
 * uploads" card (which slices to 3 client-side) and the `/invoices` ledger
 * screen (S11 — this route originally shipped in S6 capped at 20 for the
 * "recent uploads" consumer only; the ledger screen itself was never built
 * in any numbered stage, leaving the nav's "Invoices" link 404ing until
 * caught here). No pagination UI exists anywhere in this app yet, so this
 * raises the cap generously rather than adding pagination for a single
 * business-scoped table that won't realistically exceed it soon; revisit
 * if that stops being true. No detail drill-down (`GET /api/invoices/[id]`
 * + a per-invoice line-item view) — still deferred, same as the design
 * prototype's invoice-detail screen; only the list is in scope here.
 */
export async function GET() {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session
  } = result;

  const invoices = await prisma.invoice.findMany( {
    where: {
      businessId: session.user.businessId
    },
    orderBy: {
      date: 'desc'
    },
    take  : 200,
    select: {
      id           : true,
      supplier     : true,
      invoiceNumber: true,
      date         : true,
      filename     : true,
      _count       : {
        select: {
          lineItems: true 
        } 
      },
      lineItems: {
        select: {
          total: true 
        } 
      },
    },
  } );

  return Response.json( {
    invoices: invoices.map( ( invoice ) => {
      return {
        id           : invoice.id,
        supplier     : invoice.supplier,
        invoiceNumber: invoice.invoiceNumber,
        date         : invoice.date,
        filename     : invoice.filename,
        lineItemCount: invoice._count.lineItems,
        total        : invoice.lineItems.reduce(
          (
            sum, item 
          ) => {
            return sum + Number( item.total );
          },
          0,
        ),
      };
    } ),
  } );
}
