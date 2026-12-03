// Rakip raporu için sunucu verisi. Adil oyun kuralı:
// - Maçlar yalnızca `member_fixtures` görünümünden okunur (sonuç, yayın penceresi bitene kadar gizli).
// - Oyuncular için yalnızca ad ve ceza sayısı okunur (aynı dünyadaki herkese açık bilgi).
// - `tactics`, `training_plans`, `training_progress` tablolarına ve oyuncu kondisyonuna ASLA dokunulmaz.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../lib/supabase/database.types";
import { toFixture } from "../../fixtures/lib/remote-fixtures";
import { buildScoutingReport, nextOpponentId, type ScoutingReport } from "./report";

/** Raporun okuyabildiği tablolar/görünümler. Test bu listenin dışına çıkılmadığını doğrular. */
export const SCOUTING_SOURCES = ["clubs", "member_fixtures", "players"] as const;

export async function fetchScoutingReport(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<ScoutingReport | null> {
  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, league_id, worlds!inner(season_number)")
    .eq("manager_id", userId)
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (clubError) throw clubError;
  if (!club) return null;

  const [fixtures, clubs] = await Promise.all([
    supabase.from("member_fixtures").select("*")
      .eq("league_id", club.league_id).eq("season", club.worlds.season_number).eq("kind", "league")
      .order("round").order("kickoff_at").order("id"),
    supabase.from("clubs").select("id, name, short_name, crest").eq("league_id", club.league_id),
  ]);
  if (fixtures.error) throw fixtures.error;
  if (clubs.error) throw clubs.error;

  const all = fixtures.data.map(toFixture);
  const opponentId = nextOpponentId(all, club.id);
  if (!opponentId) return null;

  const { data: suspended, error: playersError } = await supabase.from("players")
    .select("id, first_name, last_name, suspension_matches")
    .eq("club_id", opponentId)
    .gt("suspension_matches", 0);
  if (playersError) throw playersError;

  return buildScoutingReport({
    opponentId,
    fixtures: all,
    clubs: clubs.data.map((c) => ({ id: c.id, name: c.name, shortName: c.short_name, crest: c.crest })),
    suspended: suspended.map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}`, matches: p.suspension_matches })),
  });
}
