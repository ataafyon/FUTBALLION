import "server-only";

import { getSupabaseServerClient } from "../../../lib/supabase/server";
import { toSquadPlayer } from "../../squad/lib/remote-player";
import { summarizeSquad, type NextClubMatch } from "./club";

export async function loadRemoteClub() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return null;

  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, name, short_name, crest, kits, facilities, league_id, worlds!inner(season_number)")
    .eq("manager_id", auth.user.id)
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (clubError) throw new Error("Kulüp bilgisi okunamadı.", { cause: clubError });
  if (!club) return null;

  const [players, fixture] = await Promise.all([
    supabase.from("players").select("*").eq("club_id", club.id),
    supabase.from("member_fixtures")
      .select("round, kickoff_at, home_club_id, away_club_id")
      .eq("league_id", club.league_id)
      .eq("season", club.worlds.season_number)
      .gt("round", 0)
      .or(`home_club_id.eq.${club.id},away_club_id.eq.${club.id}`)
      .is("result", null)
      .order("kickoff_at")
      .order("id")
      .limit(1)
      .maybeSingle(),
  ]);
  if (players.error) throw new Error("Kadro okunamadı.", { cause: players.error });
  if (fixture.error) throw new Error("Fikstür okunamadı.", { cause: fixture.error });

  let nextMatch: NextClubMatch | null = null;
  if (fixture.data) {
    const match = fixture.data;
    const atHome = match.home_club_id === club.id;
    const { data: opponent, error } = await supabase.from("clubs")
      .select("name, crest")
      .eq("id", atHome ? match.away_club_id : match.home_club_id)
      .single();
    if (error) throw new Error("Rakip kulüp okunamadı.", { cause: error });

    nextMatch = {
      fixture: { round: match.round, kickoffAt: match.kickoff_at },
      atHome,
      opponent,
    };
  }

  return {
    club: { name: club.name, shortName: club.short_name, crest: club.crest, kits: club.kits },
    facilities: club.facilities,
    squad: summarizeSquad(players.data.map(toSquadPlayer)),
    nextMatch,
  };
}
