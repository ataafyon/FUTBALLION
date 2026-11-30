import "server-only";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { fetchScoutingReport } from "./fetch-scouting";
import type { ScoutingReport } from "./report";

/**
 * Sunucu oturumu varsa { report } döner (sıradaki maç yoksa report = null).
 * Sunucu ayarı veya giriş yoksa null döner; ekran o zaman demo sezondan rapor üretir.
 */
export async function loadScoutingReport(): Promise<{ report: ScoutingReport | null } | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { report: await fetchScoutingReport(supabase, data.user.id) };
}
