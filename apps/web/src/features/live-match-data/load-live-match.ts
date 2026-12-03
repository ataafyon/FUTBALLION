import "server-only";

import { getSupabaseAdminClient } from "../../lib/supabase/admin";
import { getSupabaseServerClient } from "../../lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildLivePlayback, restoreFinishedExtraTime, type Broadcast } from "./broadcast";
import { displaySeed, prepareMatchScript } from "./script";
import { liveMatchOpensAt } from "./timing";
import { calculateStandings } from "@futballion/league";
import { toFixture } from "../fixtures/lib/remote-fixtures";
import { extendedHighlights, type ImportanceContext } from "./match-importance";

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
    .select("id, kickoff_at, home_club_id, away_club_id, result, league_id, round, season, kind")
    .eq("id", id).maybeSingle();
  if (error) throw error;
  if (!fixture) return null;

  const kickoff = Date.parse(fixture.kickoff_at);
  const serverNowMs = Date.now();
  const opensAt = liveMatchOpensAt(kickoff);
  const clubIds = [fixture.home_club_id, fixture.away_club_id];
  if (serverNowMs < opensAt) {
    const { data: clubs, error } = await supabase.from("clubs").select("id, name").in("id", clubIds);
    if (error) throw error;
    const home = clubs.find((club) => club.id === fixture.home_club_id);
    const away = clubs.find((club) => club.id === fixture.away_club_id);
    if (!home || !away) return null;
    return { kind: "closed" as const, homeName: home.name, awayName: away.name, kickoffMs: kickoff, opensAt, serverNowMs };
  }

  const rpcClient: SupabaseClient = supabase;
  let broadcast: Broadcast | null = null;
  if (serverNowMs >= kickoff) {
    const live = await rpcClient.rpc("live_fixture_broadcast", { target_fixture: id });
    if (live.error && live.error.code !== "PGRST202") throw live.error;
    broadcast = live.data as Broadcast | null;
  }

  // Maç başladıysa (sonuç sunucuda zaten hesaplandı) canlı yayın için sonucu sunucuda oku.
  let result = fixture.result;
  // Zamanlayıcı birkaç dakika gecikebilir. Yayın, maçın sunucuda oynandığı andan başlar ki seyirci baştan izlesin.
  let playedAt: string | null = null;
  if (!broadcast && !result && serverNowMs >= kickoff) {
    try {
      const admin = getSupabaseAdminClient();
      const saved = await admin.from("fixtures").select("result, played_at").eq("id", fixture.id).maybeSingle();
      result = saved.data?.result ?? null;
      playedAt = saved.data?.played_at ?? null;
    } catch {
      result = null;
    }
  }

  const [clubs, players] = await Promise.all([
    supabase.from("clubs").select("id, name, short_name, kits, crest").in("id", clubIds),
    result && !broadcast
      ? supabase.from("players").select("id, club_id, last_name, shirt_number, position")
        .in("club_id", clubIds).order("id")
      : { data: [], error: null },
  ]);
  if (clubs.error) throw clubs.error;
  if (players.error) throw players.error;
  const home = clubs.data.find((club) => club.id === fixture.home_club_id);
  const away = clubs.data.find((club) => club.id === fixture.away_club_id);
  if (!home || !away) return null;

  const teams = {
    home: {
      name: home.name, shortName: home.short_name,
      primaryColor: home.kits.home.primary, secondaryColor: home.kits.home.secondary,
    },
    away: {
      name: away.name, shortName: away.short_name,
      primaryColor: away.kits.away.primary, secondaryColor: away.kits.away.secondary,
    },
  };

  let importance: ImportanceContext = {};
  if (fixture.kind === "league" && (broadcast || result)) {
    const [league, previous] = await Promise.all([
      supabase.from("leagues").select("tier, world_id").eq("id", fixture.league_id).single(),
      supabase.from("member_fixtures").select("id, league_id, season, round, kickoff_at, home_club_id, away_club_id, result")
        .eq("league_id", fixture.league_id).eq("season", fixture.season).eq("kind", "league").lt("round", fixture.round),
    ]);
    if (league.error) throw league.error;
    if (previous.error) throw previous.error;
    const lower = await supabase.from("leagues").select("id", { count: "exact", head: true })
      .eq("world_id", league.data.world_id).eq("tier", league.data.tier + 1).eq("active", true);
    if (lower.error) throw lower.error;
    const ids = [...new Set([...clubIds, ...previous.data.flatMap((row) => [row.home_club_id, row.away_club_id])])].sort();
    const rows = calculateStandings(ids, previous.data.map(toFixture));
    const [homeRow, awayRow] = clubIds.map((clubId) => rows.find((row) => row.clubId === clubId)!);
    const leader = rows[0];
    const relegationLine = rows.at(-4);
    const inRace = [homeRow, awayRow].some((row) =>
      (league.data.tier === 1 && leader && leader.points - row.points <= 6)
      || (Boolean(lower.count) && relegationLine && Math.abs(relegationLine.points - row.points) <= 6),
    );
    importance = {
      round: fixture.round, inTitleOrRelegationRace: inRace,
      pointsGap: homeRow.played && awayRow.played ? Math.abs(homeRow.points - awayRow.points) : undefined,
    };
  }

  if (broadcast) {
    const playback = buildLivePlayback(broadcast, { matchId: id, ...teams });
    if ((includeReport || fixture.kind === "cup") && broadcast.finished && !result) {
      const saved = await supabase.from("member_fixtures").select("result").eq("id", id).single();
      if (saved.error) throw saved.error;
      result = saved.data.result;
    }
    if (broadcast.finished && result) restoreFinishedExtraTime(playback, result);
    playback.script.extendedHighlights = extendedHighlights(playback.script, importance, Date.parse(broadcast.now) - playback.startAt);
    return {
      kind: "open" as const, script: playback.script, isDemo: false, kickoffMs: playback.startAt, serverNowMs: Date.parse(broadcast.now),
      report: includeReport && broadcast.finished && result ? { result, homeClub: home, awayClub: away } : null,
      hasResult: broadcast.finished,
      broadcast: broadcast.finished ? null : broadcast,
    };
  }

  const prepared = prepareMatchScript(fixture.id, displaySeed(fixture.id), result, teams, players.data);
  const kickoffMs = broadcastStartMs(fixture.kickoff_at, playedAt);
  const report = includeReport && result && serverNowMs >= kickoffMs + prepared.script.durationMs
    ? { result, homeClub: home, awayClub: away }
    : null;

  const publishedThrough = serverNowMs - kickoffMs;
  const complete = result !== null && publishedThrough >= prepared.script.durationMs;
  if (result) {
    // Eski tek parçalı yayında henüz oynanmamış eylemleri tarayıcıya gönderme.
    const hiddenSubstitutes = new Set(prepared.script.actions.flatMap((action) =>
      action.kind === "substitution" && action.target && action.t + action.duration > publishedThrough
        ? [action.target] : [],
    ));
    prepared.script.players = prepared.script.players.filter((player) => !hiddenSubstitutes.has(player.id));
    prepared.script.actions = prepared.script.actions.filter((action) => {
      const revealAt = action.kind === "extra_time" || action.kind.startsWith("shootout_")
        ? action.t : action.t + action.duration;
      return revealAt <= publishedThrough;
    });
    prepared.script.extendedHighlights = extendedHighlights(prepared.script, importance, publishedThrough);
  }
  return { kind: "open" as const, ...prepared, kickoffMs, serverNowMs, report, hasResult: complete };
}
