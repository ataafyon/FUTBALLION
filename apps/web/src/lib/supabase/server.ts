import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseEnv } from "./env";

/**
 * Sunucu tarafı (server component, server action, route handler) için Supabase.
 * Giriş yapan kullanıcının oturumu çerezlerden okunur. Ayar yoksa null döner.
 */
export async function getSupabaseServerClient(): Promise<SupabaseClient | null> {
  if (!supabaseEnv) return null;
  const cookieStore = await cookies();
  return createServerClient(supabaseEnv.url, supabaseEnv.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server component içinden çerez yazılamaz; oturum yenilemeyi proxy (#4) üstlenecek.
        }
      },
    },
  });
}
