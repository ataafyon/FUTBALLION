import "server-only";

import type { Crest, KitColors, Player } from "@futballion/shared";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { toSquadPlayer } from "./remote-player";

export type SquadClub = {
  name: string;
  crest: Crest;
  kits: { home: KitColors };
  players: Player[];
};

export async function loadRemoteSquad(): Promise<SquadClub | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return null;

  // Fikstür ve puan durumu gibi en eski üyeliği kullanır.
  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, name, crest, kits")
    .eq("manager_id", auth.user.id)
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (clubError) throw new Error("Kulüp bilgisi okunamadı.", { cause: clubError });
  if (!club) return null;

  const { data: players, error: playersError } = await supabase.from("players")
    .select("*")
    .eq("club_id", club.id);
  if (playersError) throw new Error("Kadro okunamadı.", { cause: playersError });

  return { name: club.name, crest: club.crest, kits: club.kits, players: players.map(toSquadPlayer) };
}
