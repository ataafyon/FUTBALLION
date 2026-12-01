import type { MatchScript } from "@futballion/match-script";
import { crowdCueDuration, crowdCueKind } from "../../audio/timing";
import type { Supporters } from "./layout";

export function crowdCues(script: MatchScript) {
  return script.actions.flatMap(({ kind, side, t, highlight }) => {
    const cue = crowdCueKind(kind);
    if (!cue || (cue === "goal" && (!highlight || !side))) return [];
    return [{ start: t, kind: cue, side }];
  });
}

export function crowdReactionAt(cues: ReturnType<typeof crowdCues>, ms: number, side: Supporters) {
  let low = 0;
  let high = cues.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (cues[middle].start <= ms) low = middle + 1;
    else high = middle;
  }
  let wave = 0;
  for (let i = low - 1; i >= 0; i--) {
    const cue = cues[i];
    const age = ms - cue.start;
    if (age > crowdCueDuration.goal) break;
    if (cue.kind === "goal") {
      return cue.side === side ? 0.34 + Math.sin(age * Math.PI / 375) * 0.085 : 0;
    }
    if (age < crowdCueDuration[cue.kind]) {
      wave = Math.max(wave, 0.15 * Math.sin(Math.PI * age / crowdCueDuration[cue.kind]));
    }
  }
  return wave;
}
