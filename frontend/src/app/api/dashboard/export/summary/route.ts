import { requireOwner } from '#@/lib/auth-guards';
import { buildExportData } from '#@/lib/export/build-export-rows';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * GST summary preview for the export card (ex-GST spend / GST / inc-GST
 * total, `app.py:291-294`) — a lightweight companion to the CSV/PDF
 * download routes so the Settings screen can show these numbers without
 * downloading a file. Owner-only, same gate as the downloads themselves.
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
    summary, invoiceCount 
  } = await buildExportData(
    session.user.businessId,
    Number( business.gstRate ),
    from,
    to,
  );

  return Response.json( {
    summary,
    invoiceCount 
  } );
}
