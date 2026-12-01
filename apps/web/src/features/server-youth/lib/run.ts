import "server-only";

import { generateYouthProfile } from "@futballion/worldgen";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Süresi dolan akademi yetiştirmelerini tamamlar (#473). Her kayıt veritabanında kilitli ve
 * tek seferlik işlenir; kadro doluysa kayıt bekler ve sonraki çağrıda yeniden denenir.
 * Döndürülen sayı, bu çağrıda kadroya katılan oyuncu sayısıdır.
 */
export async function runDueYouthTrainings(client: SupabaseClient, now: Date): Promise<number> {
  const { data, error } = await client.from("youth_trainings")
    .select("id")
    .eq("status", "training")
    .lte("completes_at", now.toISOString())
    .order("completes_at")
    .order("id")
    .limit(50);
  if (error?.code === "42P01" || error?.code === "PGRST205") return 0; // migration henüz uygulanmadı
  if (error) throw error;

  let finished = 0;
  for (const { id } of data ?? []) {
    const { data: player, error: finishError } = await client.rpc("finish_youth_training", {
      p_training: id, p_profile: generateYouthProfile(id),
    });
    if (finishError) throw finishError;
    if (player) finished++;
  }
  return finished;
}
