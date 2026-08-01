import { requireSession } from '#@/lib/auth-guards';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * Poll endpoint for invoice jobs — same shape as the onboarding poll route.
 * Verifies the job belongs to the caller's business before returning
 * anything.
 */
export async function GET(
  _request: Request,
  {
    params 
  }: { params: Promise<{ jobId: string }> },
) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    jobId 
  } = await params;

  const job = await prisma.invoiceJob.findUnique( {
    where: {
      id: jobId 
    } 
  } );

  if ( !job || job.businessId !== session.user.businessId ) {
    return Response.json(
      {
        error: 'Job not found.' 
      }, {
        status: 404 
      } 
    );
  }

  return Response.json( {
    status             : job.status,
    estimatedDurationMs: job.estimatedDurationMs,
    startedAt          : job.startedAt,
    finishedAt         : job.finishedAt,
    resultJson         : job.status === 'DONE'
      ? job.resultJson
      : null,
    errorMessage: job.errorMessage,
  } );
}
