import { requireSession } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * Dashboard stat-card row — ports `app.py:137-141`'s Executive Summary.
 * `df['total'].sum()` -> totalSpend, `df["invoice_id"].nunique()` ->
 * invoiceCount (already correct in the Python dashboard — the "invoice
 * count" bug the master plan flagged actually lives in `pdf_export.py`'s
 * export report, a broken `df['invoice']` column reference that doesn't
 * exist on the line-items dataframe, not on this dashboard stat card; a
 * heads-up for S9's PDF export, not something to "fix" here). `len(df)` ->
 * lineItemCount. Shown to both roles — no role gating on this route.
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
      total    : true,
      invoiceId: true 
    },
  } );

  const totalSpend = lineItems.reduce(
    (
      sum, item 
    ) => {
      return sum + Number( item.total );
    }, 0 
  );
  const invoiceCount = new Set( lineItems.map( ( item ) => {
    return item.invoiceId;
  } ) ).size;
  const lineItemCount = lineItems.length;

  return Response.json( {
    totalSpend,
    invoiceCount,
    lineItemCount 
  } );
}
