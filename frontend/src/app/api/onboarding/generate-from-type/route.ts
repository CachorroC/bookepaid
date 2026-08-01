import { after } from "next/server";
import { z } from "zod";

import { requireSession } from "#@/lib/auth-guards";
import { RESTAURANT_TYPE_GENERATION_ESTIMATE_MS } from "#@/lib/jobs/estimate-duration";
import { processOnboardingJob } from "#@/lib/jobs/process-onboarding-job";
import { prisma } from "#@/lib/prisma";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const generateFromTypeSchema = z.object({
  restaurantType: z.string().trim().min(1, "Restaurant type is required."),
});

/**
 * Same job-creation pattern as `/api/onboarding/menu-upload`, but with no
 * file — generates a starter menu from a restaurant-type string. The
 * restaurant type is stashed in `resultJson` at creation time (overwritten
 * with `{plates}` on completion) since `InvoiceJob` has no dedicated column
 * for it — see `processOnboardingJob`'s comment for why.
 */
export async function POST(request: Request) {
  const result = await requireSession();
  if (result instanceof Response) return result;
  const { session } = result;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = generateFromTypeSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed.", issues: z.treeifyError(parsed.error) },
      { status: 400 },
    );
  }

  const job = await prisma.invoiceJob.create({
    data: {
      businessId: session.user.businessId,
      createdById: session.user.id,
      sourceType: "MENU_ONBOARDING",
      status: "PENDING",
      storagePath: "n/a/generate-from-type",
      storageBucket: "n/a",
      originalFilename: "generated-from-restaurant-type",
      mimeType: "application/json",
      fileSizeBytes: 0,
      estimatedDurationMs: RESTAURANT_TYPE_GENERATION_ESTIMATE_MS,
      resultJson: { restaurantType: parsed.data.restaurantType },
    },
  });

  after(() => processOnboardingJob(job.id));

  return Response.json({ jobId: job.id }, { status: 202 });
}
