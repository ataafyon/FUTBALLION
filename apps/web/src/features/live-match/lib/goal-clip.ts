import { GOAL_CLIP_MS, matchClips, type MatchScript } from "@futballion/match-script";

import { DEFAULT_FORMATION, placeInSlot } from "../../live-match-data/lineups";

export function goalClip(script: MatchScript, ordinal: number): MatchScript | null {
  const clip = matchClips(script, "goals")[ordinal - 1];
  if (!clip?.goal) return null;
  const start = Math.max(0, clip.end - GOAL_CLIP_MS);
  const actions = script.actions.filter((action) => action.t >= start && action.t + action.duration <= clip.end)
    .map(({ id, t, duration, windupMs, flightMs, restart, minute, kind, highlight, side, actor, target, ball, commentary, score }) => ({
      id, t: t - start, duration, windupMs, flightMs, restart, minute, kind, highlight, side, actor, target, ball, commentary, score,
    }));
  const inactive = new Set(script.actions.flatMap((action) => {
    if (action.kind !== "substitution") return [];
    const player = action.t < start ? action.actor : action.t >= clip.end ? action.target : undefined;
    return player ? [player] : [];
  }));
  const slots = { home: 0, away: 0 };
  return {
    matchId: script.matchId, home: script.home, away: script.away, speed: script.speed,
    durationMs: GOAL_CLIP_MS, actions,
    players: script.players.filter(({ id }) => !inactive.has(id)).map(({ id, side, number, name, role }) => ({
      id, side, number, name, role,
      home: placeInSlot({ id, side, number, name }, DEFAULT_FORMATION, slots[side]++ % 11).home,
    })),
  };
}
