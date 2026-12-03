import { actionAt, type MatchScript, type ScriptAction } from "@futballion/match-script";

export const crowdCueDuration = { goal: 3000, miss: 1100, penalty_missed: 1100, save: 1100 } as const;

export function crowdCueKind(kind: ScriptAction["kind"]) {
  switch (kind) {
    case "goal":
    case "miss":
    case "penalty_missed":
    case "save":
      return kind;
  }
}

export function audioActionAt(script: MatchScript, elapsedMs: number) {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > script.durationMs) return;
  const action = actionAt(script, elapsedMs);
  return action?.highlight ? action : undefined;
}

/** Hakem ve top sesleri. Tribün tepkileri (gol, "uuu", "ooo") crowd-mix.ts'te. */
export function soundEffects(kind: ScriptAction["kind"]) {
  switch (kind) {
    case "kickoff":
      return ["whistle", "kick"] as const;
    case "foul":
    case "offside":
      return ["whistle"] as const;
    case "half_time":
      return ["whistle-half"] as const;
    case "full_time":
      return ["whistle-end"] as const;
    case "pass":
    case "long_ball":
    case "shot":
    case "header":
    case "corner":
    case "free_kick":
    case "penalty":
      return ["kick"] as const;
    default:
      return [];
  }
}
