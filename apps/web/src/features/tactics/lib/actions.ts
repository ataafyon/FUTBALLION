"use server";

import { getManagedTacticsClub, loadTacticsPlayers } from "./remote-session";
import { validateRemoteTactic } from "./remote-tactic";

export async function saveRemoteTactic(value: unknown): Promise<{ error?: string }> {
  try {
    const context = await getManagedTacticsClub();
    if (!context) return { error: "Taktiği kaydetmek için giriş yap ve bir kulüp yönet." };

    const { supabase, clubId } = context;
    const players = await loadTacticsPlayers(context);
    const result = validateRemoteTactic(value, clubId, players);
    if (!result.tactic) return { error: result.error };

    const { tactic } = result;
    const { error } = await supabase.from("tactics").upsert({
      club_id: clubId,
      formation: tactic.formation,
      starting_eleven: tactic.startingEleven,
      substitutes: tactic.substitutes,
      instructions: tactic.instructions,
      updated_at: new Date().toISOString(),
    }, { onConflict: "club_id" });

    if (error) throw error;
    return {};
  } catch {
    return { error: "Taktik kaydedilemedi. Tekrar dene." };
  }
}
