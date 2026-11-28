import "server-only";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { prepareMatchScript } from "./script";

export async function loadLiveMatch(id: string, includeReport: boolean) {
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return null;
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data: fixture, error } = await supabase.from("fixtures")
    .select("id, kickoff_at, home_club_id, away_club_id, seed, result")
    .eq("id", id).maybeSingle();
  if (error) throw error;
  if (!fixture) return null;

  const clubIds = [fixture.home_club_id, fixture.away_club_id];
  const [clubs, players] = await Promise.all([
    supabase.from("clubs").select("id, name, short_name, kits, crest").in("id", clubIds),
    fixture.result
      ? supabase.from("players").select("id, club_id, last_name, shirt_number, position")
        .in("club_id", clubIds).order("id")
      : { data: [], error: null },
  ]);
  if (clubs.error) throw clubs.error;
  if (players.error) throw players.error;
  const home = clubs.data.find((club) => club.id === fixture.home_club_id);
  const away = clubs.data.find((club) => club.id === fixture.away_club_id);
  if (!home || !away) return null;

  const prepared = prepareMatchScript(fixture.id, fixture.seed, fixture.result, {
    home: {
      name: home.name, shortName: home.short_name,
      primaryColor: home.kits.home.primary, secondaryColor: home.kits.home.secondary,
    },
    away: {
      name: away.name, shortName: away.short_name,
      primaryColor: away.kits.away.primary, secondaryColor: away.kits.away.secondary,
    },
  }, players.data);

  const kickoffMs = Date.parse(fixture.kickoff_at);
  const serverNowMs = Date.now();
  const report = includeReport && fixture.result && serverNowMs >= kickoffMs + prepared.script.durationMs
    ? { result: fixture.result, homeClub: home, awayClub: away }
    : null;

  return { ...prepared, kickoffMs, serverNowMs, report, hasResult: fixture.result !== null };
}
