// GEL-09 (#312): tribün sesinin seviyesi ve katmanları (saf, testli).
// Zamanlama seyirci animasyonuyla (stadium/stands/reaction.ts) aynı: aynı eylem, aynı başlangıç (t) ve süreler.
import type { MatchScript, ScriptAction } from "@futballion/match-script";
import { crowdCueDuration, crowdCueKind } from "./timing";

/** Sakin anda tribün uğultusunun taban seviyesi (önemi orta, skor 2 fark). */
export const CROWD_BASE = 0.19;

export type CrowdLayer = "roar" | "swell" | "groan";

/**
 * Taban uğultu: maçın önemi (0–1; GEL-08 gelene kadar 0.5) ve skor yakınlığıyla yükselir.
 * Berabere / 1 fark → daha gergin tribün; 3+ fark → daha sakin.
 */
export function crowdBaseLevel(importance: number, scoreGap: number): number {
  const weight = 0.85 + Math.min(1, Math.max(0, importance)) * 0.3;
  const closeness = scoreGap === 0 ? 1.15 : scoreGap === 1 ? 1.1 : scoreGap === 2 ? 1 : 0.85;
  return CROWD_BASE * weight * closeness;
}

/** Eylemin tribünde açtığı katman: gol patlaması, atakta yükselen "uuu", kaçan pozisyonda "ooo". */
export function crowdLayer(action: Pick<ScriptAction, "kind" | "side">): { layer: CrowdLayer; strength: number } | undefined {
  const cue = crowdCueKind(action.kind);
  // Ev sahibi tribünü daha kalabalık: ev sahibi golünde patlama daha güçlü.
  if (cue === "goal") return { layer: "roar", strength: action.side === "home" ? 1 : 0.7 };
  if (cue) return { layer: "groan", strength: 0.8 };
  switch (action.kind) {
    case "shot":
    case "header":
    case "penalty":
    case "free_kick":
    case "corner":
      return { layer: "swell", strength: action.kind === "penalty" ? 1 : 0.7 };
  }
}

function scoreAt(script: MatchScript, ms: number) {
  let score = { home: 0, away: 0 };
  for (const action of script.actions) {
    if (action.t > ms) break;
    score = action.score;
  }
  return score;
}

/**
 * Şu andaki tribün seviyesi. Gol anında en az tabanın 2 katı (ev sahibi golünde daha fazla);
 * gol tezahüratı bitince yeniden tabana iner.
 */
export function crowdLevelAt(script: MatchScript, elapsedMs: number, importance = 0.5): number {
  const score = scoreAt(script, elapsedMs);
  const base = crowdBaseLevel(importance, Math.abs(score.home - score.away));
  for (let i = script.actions.length - 1; i >= 0; i--) {
    const action = script.actions[i]!;
    if (action.t > elapsedMs) continue;
    const age = elapsedMs - action.t;
    if (age > crowdCueDuration.goal) break;
    if (action.kind === "goal" && action.highlight && action.side) {
      const peak = action.side === "home" ? 2.6 : 2.1;
      // Patlama 3 sn sürer; son üçte birde yumuşakça tabana iner.
      const fade = Math.min(1, (crowdCueDuration.goal - age) / (crowdCueDuration.goal / 3));
      return base * (1 + (peak - 1) * fade);
    }
  }
  return base;
}
