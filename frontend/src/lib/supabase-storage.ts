import 'server-only';

import { randomUUID } from 'node:crypto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase Storage client (service-role key — server-only, never exposed to
 * the browser). Used to persist uploaded menu/invoice files.
 *
 * NOTE (S5): `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` is still the
 * placeholder value `<service-role-key>` — real upload/download calls will
 * fail with an auth error until a real key is provided. Callers
 * (`src/lib/jobs/process-onboarding-job.ts`) wrap `uploadFile()` in a
 * try/catch so a Storage failure surfaces as a clear, contained error
 * rather than crashing the request or corrupting job state.
 */
let client: SupabaseClient | null = null;

function getSupabaseAdminClient(): SupabaseClient {
  if ( !client ) {
    const url = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if ( !url || !serviceRoleKey ) {
      throw new Error( 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not configured.', );
    }

    client = createClient(
      url, serviceRoleKey, {
        auth: {
          persistSession: false 
        },
      } 
    );
  }

  return client;
}

export interface UploadableFile {
  buffer  : Buffer;
  filename: string;
  mimeType: string;
}

export interface UploadedFileLocation {
  path  : string;
  bucket: string;
}

/** Strips path-traversal and filesystem-unsafe characters from a filename. */
function sanitizeFilename( filename: string ): string {
  const base = filename.split( /[/\\]/ )
    .pop() ?? 'file';

  return base.replace(
    /[^a-zA-Z0-9._-]/g, '_' 
  )
    .slice( -120 ) || 'file';
}

function requireBucket(): string {
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;

  if ( !bucket ) {
    throw new Error( 'SUPABASE_STORAGE_BUCKET is not configured.' );
  }

  return bucket;
}

/**
 * Uploads a file to Supabase Storage under a per-business, collision-safe
 * path. Throws on failure — callers are responsible for catching this and
 * degrading gracefully (e.g. marking a job `FAILED` with a clear message
 * rather than letting the whole request crash).
 */
export async function uploadFile(
  businessId: string,
  file: UploadableFile,
  category: 'onboarding' | 'invoices' = 'onboarding',
): Promise<UploadedFileLocation> {
  const bucket = requireBucket();
  const path = `${ businessId }/${ category }/${ Date.now() }-${ randomUUID() }-${ sanitizeFilename( file.filename ) }`;

  const supabase = getSupabaseAdminClient();
  const {
    error 
  } = await supabase.storage
    .from( bucket )
    .upload(
      path, file.buffer, {
        contentType: file.mimeType,
        upsert     : false,
      } 
    );

  if ( error ) {
    throw new Error( `Supabase Storage upload failed: ${ error.message }` );
  }

  return {
    path,
    bucket 
  };
}

/** Downloads a previously-uploaded file back into memory. */
export async function downloadFile(
  bucket: string,
  path: string,
): Promise<Buffer> {
  const supabase = getSupabaseAdminClient();
  const {
    data, error 
  } = await supabase.storage.from( bucket )
    .download( path );

  if ( error || !data ) {
    throw new Error( `Supabase Storage download failed: ${ error?.message ?? 'no data returned' }`, );
  }

  const arrayBuffer = await data.arrayBuffer();

  return Buffer.from( arrayBuffer );
}
