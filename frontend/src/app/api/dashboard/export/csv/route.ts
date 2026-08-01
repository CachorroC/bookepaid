import { requireOwner } from '#@/lib/auth-guards';
import { buildExportData } from '#@/lib/export/build-export-rows';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const CSV_COLUMNS = [
  'date',
  'description',
  'quantity',
  'unit_price',
  'total_ex_gst',
  'gst_amount',
  'total_inc_gst',
  'category',
  'invoice_number',
] as const;

/** Wraps a value in quotes if it contains a comma/quote/newline, escaping inner quotes. */
function csvCell( value: string | number ): string {
  const str = String( value );

  if ( /[",\n]/.test( str ) ) {
    return `"${ str.replace(
      /"/g, '""' 
    ) }"`;
  }

  return str;
}

/**
 * CSV export — ports `app.py:266-302` exactly (see `buildExportData` for
 * the GST math). Owner-only, matching Python's `if user.role == "owner"`
 * gate around the whole export section (`app.py:267`).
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
    rows 
  } = await buildExportData(
    session.user.businessId,
    Number( business.gstRate ),
    from,
    to,
  );

  const lines = [
    CSV_COLUMNS.join( ',' ),
    ...rows.map( ( row ) => {
      return [
        row.date,
        row.description,
        row.quantity,
        row.unitPrice,
        row.totalExGst,
        row.gstAmount,
        row.totalIncGst,
        row.category,
        row.invoiceNumber,
      ]
        .map( csvCell )
        .join( ',' );
    }, ),
  ];
  const csv = lines.join( '\n' );

  const filename = `bookepaid_export_${ fromParam ?? 'all' }_${ toParam ?? 'all' }.csv`;

  return new Response(
    csv, {
      status : 200,
      headers: {
        'Content-Type'       : 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${ filename }"`,
      },
    } 
  );
}
