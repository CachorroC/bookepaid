import { requireSession } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * Business-scoped invoice list, used by the upload screen's "Recent
 * uploads" card. Full ledger/detail screens are a later stage's scope.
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
    take  : 20,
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
