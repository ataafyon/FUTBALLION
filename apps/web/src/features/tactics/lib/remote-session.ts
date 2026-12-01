import "server-only";

import { conditionRecoveryBonus } from "@futballion/facilities";
import { energyAt, FACILITY_MIN_LEVEL } from "@futballion/shared";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { createTactic } from "./lineup";
import { toTactic, toTacticPlayer } from "./remote-tactic";

export async function getManagedTacticsClub() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data, error: authError } = await supabase.auth.getUser();
  if (authError && authError.name !== "AuthSessionMissingError") throw authError;
  if (!data.user) return null;

  // Kadro, fikstür ve puan durumu gibi en eski üyeliği kullanır.
  const { data: club, error } = await supabase.from("clubs").select("id, facilities")
    .eq("manager_id", data.user.id).order("created_at").order("id").limit(1).maybeSingle();
  if (error) throw error;
  return club ? { supabase, clubId: club.id, fitnessLevel: club.facilities?.fitnessCenter?.level ?? FACILITY_MIN_LEVEL } : null;
}

export async function loadTacticsPlayers({ supabase, clubId, fitnessLevel }: NonNullable<Awaited<ReturnType<typeof getManagedTacticsClub>>>) {
  const { data, error } = await supabase.from("players").select("*")
    .eq("club_id", clubId).order("shirt_number");
  if (error) throw error;
  const at = new Date().toISOString();
  const bonus = conditionRecoveryBonus(fitnessLevel);
  return data.map(toTacticPlayer).map((player) => ({ ...player, condition: energyAt(player, at, bonus) }));
}

export async function loadRemoteTactics() {
  const context = await getManagedTacticsClub();
  if (!context) return null;

  const { supabase, clubId } = context;
  const [players, { data, error }] = await Promise.all([
    loadTacticsPlayers(context),
    supabase.from("tactics").select("*")
      .eq("club_id", clubId).maybeSingle(),
  ]);
  if (error) throw error;

  return { players, tactic: (data && toTactic(data, clubId, players)) ?? createTactic(clubId) };
}
