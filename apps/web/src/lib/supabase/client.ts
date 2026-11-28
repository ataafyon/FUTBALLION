"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

let browserClient: SupabaseClient<Database> | null = null;

/** Tarayıcı tarafı (client component) için Supabase. Ayar yoksa null döner. */
export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  if (!supabaseEnv) return null;
  browserClient ??= createBrowserClient<Database>(supabaseEnv.url, supabaseEnv.publishableKey);
  return browserClient;
}
