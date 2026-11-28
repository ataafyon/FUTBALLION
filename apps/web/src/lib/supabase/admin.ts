import "server-only";

import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

export function getSupabaseAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!secretKey) throw new Error("Sunucu anahtarı eksik, yöneticiye haber ver");
  if (!supabaseEnv) throw new Error("Sunucu bağlantısı hazır değil.");

  return createClient(supabaseEnv.url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
