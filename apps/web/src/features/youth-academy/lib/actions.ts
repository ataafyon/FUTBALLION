"use server";

import { ROLES } from "@futballion/shared";
import { revalidatePath } from "next/cache";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type StartResult = { ok: true } | { ok: false; error: string };

/** Akademide seçilen rolde oyuncu yetiştirmeyi başlatır; tüm kurallar start_youth_training'de. */
export async function startYouthTraining(clubId: string, role: string): Promise<StartResult> {
  if (typeof clubId !== "string" || !ROLES.some((value) => value === role)) {
    return { ok: false, error: "Geçerli bir rol seçin." };
  }
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Sunucu bağlantısı kurulamadı." };

  const { error } = await supabase.rpc("start_youth_training", { p_club: clubId, p_role: role });
  if (error) {
    const known = error.code === "P0001" || error.code === "42501";
    return { ok: false, error: known ? error.message : "Yetiştirme başlatılamadı. Tekrar deneyin." };
  }
  revalidatePath("/akademi");
  return { ok: true };
}
