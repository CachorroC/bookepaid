import { after } from "next/server";

import { requireSession } from "#@/lib/auth-guards";
import { estimateDuration } from "#@/lib/jobs/estimate-duration";
import {
  processOnboardingJob,
  registerPendingFilePayload,
} from "#@/lib/jobs/process-onboarding-job";
import { prisma } from "#@/lib/prisma";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20MB

/**
 * Multipart menu-photo/PDF upload -> job-based extraction. Creates an
 * `InvoiceJob(sourceType: MENU_ONBOARDING, status: PENDING)`, schedules
 * `after(() => processOnboardingJob(job.id))`, and responds `202 {jobId}`
 * immediately — the real async-job pattern (§B.4), reused by S6.
 */
export async function POST(request: Request) {
  const result = await requireSession();
  if (result instanceof Response) return result;
  const { session } = result;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: "Invalid multipart form data." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "A file is required." }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return Response.json(
      {
        error: `Unsupported file type: ${file.type || "unknown"}. Upload a PDF or image (JPEG/PNG/WebP/GIF).`,
      },
      { status: 400 },
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return Response.json(
      { error: "File is too large (max 20MB)." },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const estimatedDurationMs = estimateDuration(file.type, file.size);

  const job = await prisma.invoiceJob.create({
    data: {
      businessId: session.user.businessId,
      createdById: session.user.id,
      sourceType: "MENU_ONBOARDING",
      status: "PENDING",
      // Placeholder location — updated to the real Storage path/bucket by
      // processOnboardingJob() once (if) the best-effort upload succeeds.
      // See src/lib/jobs/process-onboarding-job.ts for why the upload isn't
      // awaited synchronously here.
      storagePath: `pending/${session.user.businessId}/${Date.now()}-${file.name}`,
      storageBucket: process.env.SUPABASE_STORAGE_BUCKET ?? "pending",
      originalFilename: file.name,
      mimeType: file.type,
      fileSizeBytes: file.size,
      estimatedDurationMs,
    },
  });

  registerPendingFilePayload(job.id, {
    buffer,
    filename: file.name,
    mimeType: file.type,
  });

  after(() => processOnboardingJob(job.id));

  return Response.json({ jobId: job.id }, { status: 202 });
}
