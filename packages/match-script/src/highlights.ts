import type { MatchScript, ScriptAction } from "./types";

export const GOAL_CLIP_MS = 15_000;
export type SummaryMode = "highlights" | "goals";
interface Clip { start: number; end: number; revealAt: number; goal?: ScriptAction }

export function matchClips(script: MatchScript, mode: SummaryMode): Clip[] {
  const clips: Clip[] = [];
  for (const action of script.actions) {
    if (mode === "goals") {
      if (action.kind === "shootout_start" || action.kind === "shootout_kick" || action.kind === "shootout_result"
        || (action.kind === "full_time" && clips.at(-1)?.end === action.t && action.minute >= 120)) {
        clips.push({ start: action.t, end: action.t + action.duration, revealAt: action.t });
      }
      if (action.kind !== "goal") continue;
      const end = Math.min(script.durationMs, Math.max(GOAL_CLIP_MS, action.t + action.duration + 4_000));
      clips.push({ start: Math.max(0, end - GOAL_CLIP_MS), end, revealAt: action.t, goal: action });
    } else if (action.highlight) {
      const start = Math.max(0, action.t - 8_000);
      const end = Math.min(script.durationMs, action.t + action.duration);
      const last = clips.at(-1);
      if (last && start <= last.end) last.end = Math.max(last.end, end);
      else clips.push({ start, end, revealAt: action.t });
    }
  }
  return clips;
}

export function isMediumMoment({ ball, kind, side, restart }: ScriptAction) {
  if (!ball || !side || restart) return false;
  const { from, to } = ball;
  if (kind === "shot") return Math.abs(from.x - (side === "home" ? 105 : 0)) >= 20;
  return (kind === "pass" || kind === "long_ball" || kind === "dribble")
    && (side === "home" ? to.x >= 85 && to.x > from.x : to.x <= 20 && to.x < from.x);
}
