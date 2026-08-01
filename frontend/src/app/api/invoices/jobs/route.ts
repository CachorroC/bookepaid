import { after } from 'next/server';

import { requireSession } from '#@/lib/auth-guards';
import { estimateDuration } from '#@/lib/jobs/estimate-duration';
import { processInvoiceJob,
  registerPendingInvoiceFilePayload, } from '#@/lib/jobs/process-invoice-job';
import { prisma } from '#@/lib/prisma';
import { uploadFile } from '#@/lib/supabase-storage';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const ALLOWED_MIME_TYPES = new Set( [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] );

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20MB

/**
 * Multipart invoice upload -> job-based extraction. Unlike S5's
 * `menu-upload` route, this uploads to Supabase Storage *synchronously*
 * before creating the job row (real Storage credentials now exist — see
 * `process-invoice-job.ts`'s DESIGN CHOICE note), then schedules
 * `after(() => processInvoiceJob(job.id))` for the (slower) Gemini call and
 * responds `202 {jobId}` immediately.
 */
export async function POST( request: Request ) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      {
        error: 'Invalid multipart form data.' 
      },
      {
        status: 400 
      },
    );
  }

  const file = formData.get( 'file' );

  if ( !( file instanceof File ) ) {
    return Response.json(
      {
        error: 'A file is required.' 
      }, {
        status: 400 
      } 
    );
  }

  if ( !ALLOWED_MIME_TYPES.has( file.type ) ) {
    return Response.json(
      {
        error: `Unsupported file type: ${ file.type || 'unknown' }. Upload a PDF or image (JPEG/PNG/WebP/GIF).`,
      },
      {
        status: 400 
      },
    );
  }

  if ( file.size > MAX_FILE_SIZE_BYTES ) {
    return Response.json(
      {
        error: 'File is too large (max 20MB).' 
      },
      {
        status: 400 
      },
    );
  }

  const buffer = Buffer.from( await file.arrayBuffer() );
  const estimatedDurationMs = estimateDuration(
    file.type, file.size 
  );

  let uploaded;

  try {
    uploaded = await uploadFile(
      session.user.businessId,
      {
        buffer,
        filename: file.name,
        mimeType: file.type 
      },
      'invoices',
    );
  } catch ( error ) {
    console.error(
      '[POST /api/invoices/jobs] Storage upload failed:', error 
    );

    return Response.json(
      {
        error: 'Couldn\'t upload the file. Please try again.' 
      },
      {
        status: 502 
      },
    );
  }

  const job = await prisma.invoiceJob.create( {
    data: {
      businessId      : session.user.businessId,
      createdById     : session.user.id,
      sourceType      : 'INVOICE',
      status          : 'PENDING',
      storagePath     : uploaded.path,
      storageBucket   : uploaded.bucket,
      originalFilename: file.name,
      mimeType        : file.type,
      fileSizeBytes   : file.size,
      estimatedDurationMs,
    },
  } );

  registerPendingInvoiceFilePayload(
    job.id, {
      buffer,
      mimeType: file.type,
    } 
  );

  after( () => {
    return processInvoiceJob( job.id );
  } );

  return Response.json(
    {
      jobId: job.id 
    }, {
      status: 202 
    } 
  );
}
