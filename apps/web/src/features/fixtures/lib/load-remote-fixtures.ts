import "server-only";

import { getSupabaseServerClient } from "../../../lib/supabase/server";
import { toRemoteSchedule, type RemoteSchedule } from "./remote-fixtures";

export async function loadRemoteFixtures(): Promise<RemoteSchedule | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return null;

  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, league_id, worlds!inner(season_number)")
    .eq("manager_id", auth.user.id)
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (clubError) throw clubError;
  if (!club) return null;

  const season = club.worlds.season_number;
  const [fixtures, clubs] = await Promise.all([
    supabase.from("member_fixtures").select("*")
      .eq("league_id", club.league_id).eq("season", season).in("kind", ["league", "cup"])
      .order("round").order("kickoff_at").order("id"),
    supabase.from("clubs").select("id, name, short_name, crest").eq("league_id", club.league_id),
  ]);
  if (fixtures.error) throw fixtures.error;
  if (clubs.error) throw clubs.error;

  return { ...toRemoteSchedule(season, fixtures.data, clubs.data, club.id), serverNowMs: Date.now() };
}
