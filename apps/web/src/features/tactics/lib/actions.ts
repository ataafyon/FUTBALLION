"use server";

import { getManagedTacticsClub, loadTacticsPlayers } from "./remote-session";
import { validateRemoteTactic } from "./remote-tactic";
import { tacticSaveErrorMessage } from "./save-error";

export async function saveRemoteTactic(value: unknown): Promise<{ error?: string }> {
  try {
    const context = await getManagedTacticsClub();
    if (!context) return { error: "Taktiği kaydetmek için giriş yap ve bir kulüp yönet." };

    const { supabase, clubId } = context;
    const players = await loadTacticsPlayers(context);
    const result = validateRemoteTactic(value, clubId, players);
    if (!result.tactic) return { error: result.error };

    const { tactic } = result;
    const row = {
      club_id: clubId,
      formation: tactic.formation,
      starting_eleven: tactic.startingEleven,
      substitutes: tactic.substitutes,
      instructions: tactic.instructions,
      updated_at: new Date().toISOString(),
    };
    const planRow = { ...row, substitution_plan: tactic.substitutionPlan ?? [] };
    // Ortak veritabanı tipleri migration uygulanınca yeniden üretilecek.
    const { error } = await supabase.from("tactics").upsert<typeof row>(planRow, { onConflict: "club_id" });
    if (error?.code === "PGRST204" && !tactic.substitutionPlan?.length) {
      const legacy = await supabase.from("tactics").upsert(row, { onConflict: "club_id" });
      if (legacy.error) throw legacy.error;
    } else if (error) throw error;
    return {};
  } catch (error) {
    return { error: tacticSaveErrorMessage(error) };
  }
}
