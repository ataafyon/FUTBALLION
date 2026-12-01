import "server-only";

import { selectLiveFixture } from "../../../../features/live-match/lib/select-live-fixture";
import { getSupabaseServerClient } from "../../../../lib/supabase/server";

type LiveFixtureTarget = { kind: "visitor" } | { kind: "no-fixture" } | { kind: "fixture"; id: string };

export async function loadLiveFixtureTarget(): Promise<LiveFixtureTarget> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { kind: "visitor" };

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError && authError.name !== "AuthSessionMissingError") {
    throw new Error("Oturum bilgisi okunamadı.", { cause: authError });
  }
  if (!auth.user) return { kind: "visitor" };

  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, league_id, worlds!inner(season_number)")
    .eq("manager_id", auth.user.id)
    .order("created_at").order("id")
    .limit(1).maybeSingle();
  if (clubError) throw new Error("Kulüp bilgisi okunamadı.", { cause: clubError });
  if (!club) return { kind: "no-fixture" };

  const { data: fixtures, error } = await supabase.from("member_fixtures")
    .select("id, kickoff_at")
    // Lig ve dostluk maçları (dostlukta ev sahibi başka ligde olabilir).
    .eq("season", club.worlds.season_number)
    .or(`home_club_id.eq.${club.id},away_club_id.eq.${club.id}`)
    .is("result", null)
    .order("kickoff_at").order("id");
  if (error) throw new Error("Fikstür okunamadı.", { cause: error });

  const fixture = selectLiveFixture(fixtures, Date.now());
  return fixture ? { kind: "fixture", id: fixture.id } : { kind: "no-fixture" };
}
