import "server-only";

import { liveMatchHref, liveMatchOpensAt } from "../../../../features/live-match-data/timing";
import { selectLiveFixture } from "../../../../features/live-match/lib/select-live-fixture";
import { getSupabaseServerClient } from "../../../../lib/supabase/server";

type LiveFixtureTarget = { kind: "visitor" } | { kind: "no-fixture" } | { kind: "fixture"; href: string }
  | { kind: "upcoming"; opponent: string; kickoffAt: string; delayMs: number };

export async function loadLiveFixtureTarget(): Promise<LiveFixtureTarget> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { kind: "visitor" };

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError && authError.name !== "AuthSessionMissingError") {
    throw new Error("Oturum bilgisi okunamadı.", { cause: authError });
  }
  if (!auth.user) return { kind: "visitor" };

  const { data: club, error: clubError } = await supabase.from("clubs")
    .select("id, worlds!inner(season_number)")
    .eq("manager_id", auth.user.id)
    .order("created_at").order("id")
    .limit(1).maybeSingle();
  if (clubError) throw new Error("Kulüp bilgisi okunamadı.", { cause: clubError });
  if (!club) return { kind: "no-fixture" };

  const { data: fixtures, error } = await supabase.from("member_fixtures")
    .select("id, kickoff_at, home_club_id, away_club_id")
    // Lig ve dostluk maçları (dostlukta ev sahibi başka ligde olabilir).
    .eq("season", club.worlds.season_number)
    .or(`home_club_id.eq.${club.id},away_club_id.eq.${club.id}`)
    .is("result", null)
    .order("kickoff_at").order("id");
  if (error) throw new Error("Fikstür okunamadı.", { cause: error });

  const serverNowMs = Date.now();
  const selected = selectLiveFixture(fixtures, serverNowMs);
  const fixture = fixtures.find(({ id }) => id === selected?.id);
  if (!fixture) return { kind: "no-fixture" };

  const kickoffMs = Date.parse(fixture.kickoff_at);
  const href = liveMatchHref(fixture.id, kickoffMs, serverNowMs);
  if (href) return { kind: "fixture", href };

  const opponentId = fixture.home_club_id === club.id ? fixture.away_club_id : fixture.home_club_id;
  const { data: opponent, error: opponentError } = await supabase.from("clubs")
    .select("name").eq("id", opponentId).maybeSingle();
  if (opponentError) throw new Error("Rakip kulüp bilgisi okunamadı.", { cause: opponentError });
  return {
    kind: "upcoming", opponent: opponent?.name ?? "Rakip kulüp", kickoffAt: fixture.kickoff_at,
    delayMs: liveMatchOpensAt(kickoffMs) - serverNowMs,
  };
}
