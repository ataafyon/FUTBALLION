import type { MatchScript, ScriptAction } from "@futballion/match-script";

export const REPLAY_WINDOW_MS = 6000;
export const REPLAY_SPEED = 0.5;

export interface CameraFrame {
  liveTimeMs: number;
  sceneTimeMs: number;
  replayGoal?: ScriptAction;
}

/**
 * Oynatma saati gerçek geçen süreyi, sahne saati çizilecek senaryo anını verir.
 * Tekrarda sahneyi sceneTimeMs ile örnekle, canlı spikeri liveTimeMs ile ilerlet.
 * Senaryo değiştiğinde zaman çizelgesini yeniden oluştur.
 */
export function createCameraTimeline(script: MatchScript, {
  from = 0, rate = 1, availableFrom = Infinity, waitForCelebration = false,
} = {}): (elapsedMs: number) => CameraFrame {
  let liveAnchor = from;
  let elapsedAnchor = 0;
  const replays = script.actions.flatMap((goal, index) => {
    if (goal.kind !== "goal") return [];
    const goalEnd = Math.min(script.durationMs, goal.t + goal.duration);
    const next = script.actions[index + 1];
    // Gol sevincinden önce top santraya dönebilir.
    const afterReturn = next?.restart === "goal" ? script.actions[index + 2] : next;
    const celebration = afterReturn?.kind === "celebration" ? afterReturn : undefined;
    // Canlı senaryoda gol sevinci bir sonraki sunucu güncellemesinde gelebilir.
    if (!celebration && waitForCelebration) return [];
    const resumeAt = Math.min(script.durationMs, celebration ? celebration.t + celebration.duration : goalEnd);
    // Sarma veya canlıya dönüş, hedefe kadar olan tekrarları atlar.
    if (goal.t < from || resumeAt <= from || goalEnd <= 0) return [];
    const sceneStart = Math.max(0, goalEnd - REPLAY_WINDOW_MS);
    const startsAt = Math.max(elapsedAnchor + (resumeAt - liveAnchor) / rate, resumeAt - availableFrom);
    const endsAt = startsAt + (goalEnd - sceneStart) / REPLAY_SPEED;
    liveAnchor = resumeAt;
    elapsedAnchor = endsAt;
    // Sonraki eylem tekrar bitince devreye girer. Gol skoru bu anda zaten işlenmiştir.
    const holdAt = celebration ? Math.max(goalEnd, resumeAt - 0.001) : resumeAt;
    return [{ goal, resumeAt, holdAt, sceneStart, startsAt, endsAt }];
  });

  return (elapsedMs) => {
    const elapsed = Math.max(0, elapsedMs);
    let liveAnchor = from;
    let elapsedAnchor = 0;

    for (const replay of replays) {
      if (elapsed < replay.startsAt) break;
      if (elapsed < replay.endsAt) {
        return {
          liveTimeMs: replay.holdAt,
          sceneTimeMs: replay.sceneStart + (elapsed - replay.startsAt) * REPLAY_SPEED,
          replayGoal: replay.goal,
        };
      }
      liveAnchor = replay.resumeAt;
      elapsedAnchor = replay.endsAt;
    }

    const liveTimeMs = Math.min(script.durationMs, Math.max(0, availableFrom + elapsed),
      liveAnchor + (elapsed - elapsedAnchor) * rate);
    return { liveTimeMs, sceneTimeMs: liveTimeMs };
  };
}

const goalCameraKinds = new Set(["shot", "header", "goal", "penalty", "penalty_missed"]);

export function cameraCues(script: MatchScript) {
  let end: -1 | 1 | undefined;
  const cues = new Map<ScriptAction, -1 | 1>();
  for (const action of script.actions) {
    if (goalCameraKinds.has(action.kind) && action.side) end = action.side === "home" ? 1 : -1;
    if (end !== undefined) cues.set(action, end);
  }
  return cues;
}
