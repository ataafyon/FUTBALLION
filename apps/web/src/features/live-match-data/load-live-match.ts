import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { displaySeed, prepareMatchScript } from "./script";

/** Yayın başlangıcı: maç başlama saatinden sonra oynandıysa oynandığı an, değilse başlama saati. */
export function broadcastStartMs(kickoffAt: string, playedAt: string | null) {
  const kickoff = Date.parse(kickoffAt);
  const played = playedAt ? Date.parse(playedAt) : Number.NaN;
  return Number.isFinite(played) && played > kickoff ? played : kickoff;
}

export async function loadLiveMatch(id: string, includeReport: boolean) {
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return null;
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  // Adil oyun: üye görünümü seed'i hiç vermez, sonucu yayın bitince verir. Üyelik de burada doğrulanır.
  const { data: fixture, error } = await supabase.from("member_fixtures")
    .select("id, kickoff_at, home_club_id, away_club_id, result")
    .eq("id", id).maybeSingle();
  if (error) throw error;
  if (!fixture) return null;

  // Maç başladıysa (sonuç sunucuda zaten hesaplandı) canlı yayın için sonucu sunucuda oku.
  let result = fixture.result;
  // Zamanlayıcı birkaç dakika gecikebilir. Yayın, maçın sunucuda oynandığı andan başlar ki seyirci baştan izlesin.
  let playedAt: string | null = null;
  if (!result && Date.now() >= Date.parse(fixture.kickoff_at)) {
    try {
      const admin = getSupabaseAdminClient();
      const saved = await admin.from("fixtures").select("result, played_at").eq("id", fixture.id).maybeSingle();
      result = saved.data?.result ?? null;
      playedAt = saved.data?.played_at ?? null;
    } catch {
      result = null;
    }
  }

  const clubIds = [fixture.home_club_id, fixture.away_club_id];
  const [clubs, players] = await Promise.all([
    supabase.from("clubs").select("id, name, short_name, kits, crest").in("id", clubIds),
    result
      ? supabase.from("players").select("id, club_id, last_name, shirt_number, position")
        .in("club_id", clubIds).order("id")
      : { data: [], error: null },
  ]);
  if (clubs.error) throw clubs.error;
  if (players.error) throw players.error;
  const home = clubs.data.find((club) => club.id === fixture.home_club_id);
  const away = clubs.data.find((club) => club.id === fixture.away_club_id);
  if (!home || !away) return null;

  const prepared = prepareMatchScript(fixture.id, displaySeed(fixture.id), result, {
    home: {
      name: home.name, shortName: home.short_name,
      primaryColor: home.kits.home.primary, secondaryColor: home.kits.home.secondary,
    },
    away: {
      name: away.name, shortName: away.short_name,
      primaryColor: away.kits.away.primary, secondaryColor: away.kits.away.secondary,
    },
  }, players.data);

  const kickoffMs = broadcastStartMs(fixture.kickoff_at, playedAt);
  const serverNowMs = Date.now();
  const report = includeReport && result && serverNowMs >= kickoffMs + prepared.script.durationMs
    ? { result, homeClub: home, awayClub: away }
    : null;

  return { ...prepared, kickoffMs, serverNowMs, report, hasResult: result !== null };
}
