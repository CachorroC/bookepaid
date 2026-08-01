import { createClient } from "@supabase/supabase-js";

async function main() {
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
  const bucket = process.env.SUPABASE_STORAGE_BUCKET!;
  const { data: existing } = await supabase.storage.listBuckets();
  if (existing?.some((b) => b.name === bucket)) {
    console.log("bucket already exists:", bucket);
    return;
  }
  const { error } = await supabase.storage.createBucket(bucket, { public: false });
  if (error) {
    console.error("failed to create bucket:", error.message);
    process.exit(1);
  }
  console.log("created bucket:", bucket);
}

main();
