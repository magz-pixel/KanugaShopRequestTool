import { createClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const TTL_SEC = 60 * 15;

/**
 * Signed URL for a receipt object. Prefer `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`
 * so office managers/owners can view uploads (RLS on `storage.objects` often only
 * matches the uploader; the service role bypasses that for trusted server-side use).
 */
export async function getReceiptSignedUrl(
  storagePath: string,
): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await admin.storage
      .from("receipts")
      .createSignedUrl(storagePath, TTL_SEC);
    if (!error && data?.signedUrl) return data.signedUrl;
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage
    .from("receipts")
    .createSignedUrl(storagePath, TTL_SEC);
  return data?.signedUrl ?? null;
}

/** Best-effort remove of a receipt object (service role only). */
export async function deleteReceiptStorageObject(storagePath: string): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return;
  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  await admin.storage.from("receipts").remove([storagePath]);
}
