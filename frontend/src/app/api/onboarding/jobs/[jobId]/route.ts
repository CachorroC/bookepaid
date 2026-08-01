import { requireSession } from "#@/lib/auth-guards";
import { prisma } from "#@/lib/prisma";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * Poll endpoint for onboarding jobs — the same shape S6 (invoice upload)
 * will follow for its own job polling. Verifies the job belongs to the
 * caller's business before returning anything.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> },
) {
  const result = await requireSession();
  if (result instanceof Response) return result;
  const { session } = result;

  const { jobId } = await params;

  const job = await prisma.invoiceJob.findUnique({ where: { id: jobId } });
  if (!job || job.businessId !== session.user.businessId) {
    return Response.json({ error: "Job not found." }, { status: 404 });
  }

  return Response.json({
    status: job.status,
    estimatedDurationMs: job.estimatedDurationMs,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    // Before DONE, resultJson may hold in-flight bookkeeping (e.g. the
    // stashed restaurantType for a generate-from-type job) that isn't
    // meant for the client — only surface it once the job is actually done.
    resultJson: job.status === "DONE" ? job.resultJson : null,
    errorMessage: job.errorMessage,
  });
}
