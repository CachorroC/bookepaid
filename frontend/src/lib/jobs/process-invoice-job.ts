import 'server-only';

import type { Prisma } from '#@/generated/prisma/client';
import { extractInvoiceLineItems, type ExtractedLineItem } from '#@/lib/genai';
import { prisma } from '#@/lib/prisma';

export interface InvoiceJobFilePayload {
  buffer  : Buffer;
  mimeType: string;
}

/**
 * In-memory hand-off from the upload route to the `after()`-scheduled job,
 * for the Gemini call only — NOT for Storage. Unlike S5's
 * `process-onboarding-job.ts` (which deferred the Storage upload into the
 * job as a best-effort side effect, since Storage credentials were still
 * placeholders then), this stage's upload route does the Storage upload
 * *synchronously* before creating the `InvoiceJob` row, now that real
 * `SUPABASE_SERVICE_ROLE_KEY`/`GEMINI_API_KEY` values exist — `InvoiceJob`'s
 * `storagePath`/`storageBucket` columns are non-nullable, so this fits the
 * schema more naturally than S5's placeholder-path workaround. The file
 * bytes are still handed through this registry (not re-downloaded from
 * Storage) purely to avoid a redundant round-trip for the Gemini call.
 */
const pendingFilePayloads = new Map<string, InvoiceJobFilePayload>();

export function registerPendingInvoiceFilePayload(
  jobId: string,
  payload: InvoiceJobFilePayload,
): void {
  pendingFilePayloads.set(
    jobId, payload 
  );
}

export interface InvoiceJobResult {
  lineItems: ExtractedLineItem[];
}

/**
 * Runs one `InvoiceJob` (sourceType `INVOICE`) to completion:
 * PENDING -> PROCESSING -> DONE (`resultJson: {lineItems}`) | FAILED
 * (`errorMessage`). Intended to be invoked from `after()` so the triggering
 * request has already responded with `202 {jobId}`.
 */
export async function processInvoiceJob( jobId: string ): Promise<void> {
  const job = await prisma.invoiceJob.findUnique( {
    where: {
      id: jobId 
    } 
  } );

  if ( !job ) {
    pendingFilePayloads.delete( jobId );

    return;
  }

  await prisma.invoiceJob.update( {
    where: {
      id: jobId 
    },
    data: {
      status   : 'PROCESSING',
      startedAt: new Date() 
    },
  } );

  try {
    const filePayload = pendingFilePayloads.get( jobId );

    if ( !filePayload ) {
      throw new Error( 'Missing uploaded file bytes for this job.' );
    }

    pendingFilePayloads.delete( jobId );

    const lineItems = await extractInvoiceLineItems(
      filePayload.buffer,
      filePayload.mimeType,
    );

    // Cast needed since `InvoiceJobResult`/`ExtractedLineItem` are named
    // interfaces (no index signature), which Prisma's `InputJsonValue`
    // requires structurally — the underlying value is plain JSON regardless.
    const result = {
      lineItems 
    } satisfies InvoiceJobResult as unknown as Prisma.InputJsonValue;

    await prisma.invoiceJob.update( {
      where: {
        id: jobId 
      },
      data: {
        status      : 'DONE',
        finishedAt  : new Date(),
        resultJson  : result,
        errorMessage: null,
      },
    } );
  } catch ( error ) {
    pendingFilePayloads.delete( jobId );
    const message
      = error instanceof Error
        ? error.message
        : 'Unknown error while reading the invoice.';
    console.error(
      `[processInvoiceJob] Job ${ jobId } failed:`, error 
    );
    await prisma.invoiceJob.update( {
      where: {
        id: jobId 
      },
      data: {
        status      : 'FAILED',
        finishedAt  : new Date(),
        errorMessage: message,
      },
    } );
  }
}
