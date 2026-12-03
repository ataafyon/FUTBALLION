import "server-only";

import { cache } from "react";
import type { MatchScript, ScriptAction, TeamInfo } from "@futballion/match-script";
import type { MatchResult } from "@futballion/shared";
import { supabaseEnv } from "../../lib/supabase/env";
import { getSupabaseAdminClient } from "../../lib/supabase/admin";
import { displaySeed, prepareMatchScript } from "../../features/live-match-data/script";
import { goalClip } from "../../features/live-match/lib/goal-clip";
import { matchUuid } from "../../features/match-report/lib/share-path";

type Segment = {
  segment: number;
  published_at: string;
  duration_ms: number;
};

type Broadcast = {
  players: MatchScript["players"];
  substitutes: { player: MatchScript["players"][number] }[];
  actions: ScriptAction[];
};

export function goalOrdinal(value: string) {
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

export function broadcastEnded(segments: Segment[], kickoff: number, now: number) {
  const [first, second] = segments;
  if (!first || first.segment !== 1 || !second || second.segment !== 2) return false;
  const starts = [Date.parse(first.published_at), Date.parse(second.published_at)];
  return starts.every((start, index) => start >= kickoff && now >= start + segments[index].duration_ms);
}

export function sharedGoals(result: MatchResult) {
  return result.events.filter((event) => event.type === "goal").sort((a, b) => a.minute - b.minute)
    .map(({ playerId, teamId, minute }) => ({
      minute,
      side: teamId === result.homeTeamId ? "home" as const : "away" as const,
      scorer: playerId ? result.playerNames?.[playerId] ?? "Oyuncu" : "Oyuncu",
    }));
}

export const loadSharedMatch = cache(async (id: string, ordinal?: number, withClip = false) => {
  if (!supabaseEnv || !matchUuid.test(id)) return null;
  const admin = getSupabaseAdminClient();
  const fixture = await admin.from("fixtures").select("kickoff_at, played_at, result").eq("id", id)
    .maybeSingle().overrideTypes<{ kickoff_at: string; played_at: string | null; result: MatchResult | null }, { merge: false }>();
  if (fixture.error) throw fixture.error;
  const result = fixture.data?.result;
  if (!fixture.data || !result) return null;

  const kickoff = Date.parse(fixture.data.kickoff_at);
  const now = Date.now();
  if (!(now >= kickoff)) return null;
  const segments = await admin.from("fixture_segments").select("segment, published_at, duration_ms")
    .eq("fixture_id", id).order("segment").overrideTypes<Segment[], { merge: false }>();
  if (segments.error) throw segments.error;
  if (segments.data.length && !broadcastEnded(segments.data, kickoff, now)) return null;

  const goals = sharedGoals(result);
  const goal = ordinal === undefined ? null : goals[ordinal - 1];
  if (ordinal !== undefined && !goal) return null;

  const clubIds = [result.homeTeamId, result.awayTeamId];
  const clubs = await admin.from("clubs").select("id, name, short_name, kits").in("id", clubIds);
  if (clubs.error) throw clubs.error;
  const teams = Object.fromEntries((["home", "away"] as const).flatMap((side, index) => {
    const club = clubs.data.find((row) => row.id === clubIds[index]);
    if (!club) return [];
    const kit = club.kits[side] ?? club.kits.home;
    const team: TeamInfo = { name: club.name, shortName: club.short_name, primaryColor: kit.primary, secondaryColor: kit.secondary };
    return [[side, team]];
  })) as Partial<Record<"home" | "away", TeamInfo>>;
  if (!teams.home || !teams.away) return null;
  const { home, away } = teams;
  let script: MatchScript | undefined;
  if (!segments.data.length) {
    const players = await admin.from("players").select("id, club_id, last_name, shirt_number, position").in("club_id", clubIds).order("id");
    if (players.error) throw players.error;
    script = prepareMatchScript(id, displaySeed(id), result, { home, away }, players.data).script;
    // Eski maçlarda oynatma, geç işlendiyse kayıt anından başlar.
    const playedAt = fixture.data.played_at ? Date.parse(fixture.data.played_at) : kickoff;
    const duration = fixture.data.played_at ? script.durationMs : Math.max(script.durationMs, 90 * 60_000);
    if (!(now >= Math.max(kickoff, playedAt) + duration)) return null;
  } else if (withClip && goal) {
    const payload = await admin.from("fixture_segments").select("broadcast").eq("fixture_id", id).order("segment")
      .overrideTypes<{ broadcast: Broadcast }[], { merge: false }>();
    if (payload.error) throw payload.error;
    const [first, second] = payload.data.map(({ broadcast }) => broadcast);
    if (!first || !second) return null;
    const offset = segments.data[0].duration_ms;
    script = {
      matchId: id, home, away, durationMs: offset + segments.data[1].duration_ms,
      players: [...first.players, ...first.substitutes.map(({ player }) => player), ...second.substitutes.map(({ player }) => player)],
      actions: [...first.actions, ...second.actions.map((action) => ({ ...action, t: action.t + offset }))],
    };
  }

  const clip = withClip && ordinal !== undefined && script ? goalClip(script, ordinal) : null;
  if (withClip && goal && !clip) return null;
  return { id, home, away, homeGoals: result.homeGoals, awayGoals: result.awayGoals, goals, goal, clip };
});
