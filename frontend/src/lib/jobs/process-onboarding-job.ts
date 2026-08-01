import "server-only";

import {
  extractPlatesFromMenu,
  generatePlatesForRestaurantType,
  type ProposedPlate,
} from "#@/lib/anthropic";
import { prisma } from "#@/lib/prisma";
import { uploadFile } from "#@/lib/supabase-storage";

export interface OnboardingJobFilePayload {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}

/**
 * In-memory hand-off from the upload route to the `after()`-scheduled job.
 *
 * DESIGN CHOICE (S5, explicit): the plan asked us to decide between (a)
 * round-tripping the uploaded file through Supabase Storage (upload in the
 * route, re-download inside the job) or (b) passing the file bytes straight
 * through the `after()` closure in-memory for this stage. We chose (b):
 * `SUPABASE_SERVICE_ROLE_KEY` is still a placeholder value this stage (see
 * `.env.local`), so a synchronous Storage upload in the POST route would
 * make the route un-testable end-to-end without live credentials. Instead,
 * the route responds `202` immediately with the file bytes handed off via
 * this registry, and `processOnboardingJob` both (1) fires a best-effort
 * Storage upload — for real persistence once real credentials exist, never
 * blocking or failing the job if it errors — and (2) uses the in-memory
 * bytes directly for the Anthropic call, independent of whether the Storage
 * upload succeeded. S6 (invoice upload) should revisit whether to make the
 * Storage round-trip the primary path once Storage is live-testable.
 */
const pendingFilePayloads = new Map<string, OnboardingJobFilePayload>();

export function registerPendingFilePayload(
  jobId: string,
  payload: OnboardingJobFilePayload,
): void {
  pendingFilePayloads.set(jobId, payload);
}

/**
 * Runs one `InvoiceJob` (sourceType `MENU_ONBOARDING`) to completion:
 * PENDING -> PROCESSING -> DONE (`resultJson: {plates}`) | FAILED
 * (`errorMessage`). Intended to be invoked from `after()` so the triggering
 * request has already responded with `202 {jobId}`.
 */
export async function processOnboardingJob(jobId: string): Promise<void> {
  const job = await prisma.invoiceJob.findUnique({ where: { id: jobId } });
  if (!job) {
    // Nothing to do — the job row is gone (shouldn't happen in practice).
    pendingFilePayloads.delete(jobId);
    return;
  }

  await prisma.invoiceJob.update({
    where: { id: jobId },
    data: { status: "PROCESSING", startedAt: new Date() },
  });

  try {
    let plates: ProposedPlate[];

    const filePayload = pendingFilePayloads.get(jobId);
    if (filePayload) {
      pendingFilePayloads.delete(jobId);

      // Best-effort Storage persistence — see the DESIGN CHOICE note above.
      // Failure here must never fail the job; the Anthropic call below uses
      // the in-memory bytes regardless.
      try {
        const uploaded = await uploadFile(job.businessId, filePayload);
        await prisma.invoiceJob.update({
          where: { id: jobId },
          data: {
            storagePath: uploaded.path,
            storageBucket: uploaded.bucket,
          },
        });
      } catch (storageError) {
        console.error(
          `[processOnboardingJob] Supabase Storage upload failed for job ${jobId} (continuing with in-memory file bytes):`,
          storageError,
        );
      }

      plates = await extractPlatesFromMenu(
        filePayload.buffer,
        filePayload.mimeType,
      );
    } else {
      // No file payload => this is a generate-from-restaurant-type job.
      // The restaurant type was stashed in `resultJson` at creation time
      // (see POST /api/onboarding/generate-from-type) since `InvoiceJob`
      // has no dedicated column for it and `sourceType` only distinguishes
      // INVOICE vs MENU_ONBOARDING, not the two onboarding sub-flows.
      const stashed = job.resultJson as { restaurantType?: string } | null;
      const restaurantType = stashed?.restaurantType;
      if (!restaurantType) {
        throw new Error(
          "Job is missing a restaurantType (expected for a non-file onboarding job).",
        );
      }
      plates = await generatePlatesForRestaurantType(restaurantType);
    }

    await prisma.invoiceJob.update({
      where: { id: jobId },
      data: {
        status: "DONE",
        finishedAt: new Date(),
        resultJson: { plates },
        errorMessage: null,
      },
    });
  } catch (error) {
    pendingFilePayloads.delete(jobId);
    const message =
      error instanceof Error
        ? error.message
        : "Unknown error while generating the menu.";
    console.error(`[processOnboardingJob] Job ${jobId} failed:`, error);
    await prisma.invoiceJob.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        finishedAt: new Date(),
        errorMessage: message,
      },
    });
  }
}
