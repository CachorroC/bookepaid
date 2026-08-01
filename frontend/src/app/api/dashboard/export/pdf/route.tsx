import { renderToBuffer } from '@react-pdf/renderer';

import { requireOwner } from '#@/lib/auth-guards';
import { buildExportData } from '#@/lib/export/build-export-rows';
import { ReportDocument } from '#@/lib/export/ReportDocument';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * PDF export — ports `backend/pdf_export.py`'s report (see
 * `ReportDocument` for the exact section-by-section mapping and the
 * documented pie-chart-image omission). Owner-only, matching Python's
 * `if user.role == "owner"` gate around the whole export section.
 */
export async function GET( request: Request ) {
  const result = await requireOwner();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    searchParams 
  } = new URL( request.url );
  const fromParam = searchParams.get( 'from' );
  const toParam = searchParams.get( 'to' );
  const from = fromParam
    ? new Date( fromParam )
    : undefined;
  const to = toParam
    ? new Date( toParam )
    : undefined;

  const business = await prisma.business.findUniqueOrThrow( {
    where: {
      id: session.user.businessId 
    },
  } );

  const {
    rows, summary, invoiceCount 
  } = await buildExportData(
    session.user.businessId,
    Number( business.gstRate ),
    from,
    to,
  );

  const categoryTotalsMap = new Map<string, number>();

  for ( const row of rows ) {
    categoryTotalsMap.set(
      row.category,
      ( categoryTotalsMap.get( row.category ) ?? 0 ) + row.totalIncGst,
    );
  }

  const categoryTotals = Array.from( categoryTotalsMap.entries() )
    .map( ( [
      category,
      total
    ] ) => {
      return {
        category,
        total 
      };
    }, );

  const rangeLabel
    = fromParam && toParam
      ? `${ fromParam } to ${ toParam }`
      : fromParam
        ? `From ${ fromParam }`
        : toParam
          ? `Through ${ toParam }`
          : 'All time';

  const document = (
    <ReportDocument
      businessName={business.name}
      rangeLabel={rangeLabel}
      rows={rows}
      summary={summary}
      invoiceCount={invoiceCount}
      categoryTotals={categoryTotals}
    />
  );
  const buffer = await renderToBuffer( document );

  const filename = `bookepaid_export_${ fromParam ?? 'all' }_${ toParam ?? 'all' }.pdf`;

  return new Response(
    new Uint8Array( buffer ), {
      status : 200,
      headers: {
        'Content-Type'       : 'application/pdf',
        'Content-Disposition': `attachment; filename="${ filename }"`,
      },
    } 
  );
}
