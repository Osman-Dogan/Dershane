import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// Service-role client — RLS'i bypass eder. SADECE sunucu tarafı script/route'larda
// kullanılır (ör. scripts/seed-identity.mjs). İstemci bileşenlerinde ASLA import edilmemeli.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY tanımlı değil.");
  }
  return createSupabaseClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
