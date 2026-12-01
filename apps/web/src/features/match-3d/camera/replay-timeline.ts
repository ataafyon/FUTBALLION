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
export function createCameraTimeline(script: MatchScript): (elapsedMs: number) => CameraFrame {
  let delay = 0;
  const replays = script.actions
    .filter((action) => action.kind === "goal")
    .map((goal) => ({ goal, goalEnd: Math.min(script.durationMs, goal.t + goal.duration) }))
    .sort((a, b) => a.goalEnd - b.goalEnd)
    .map(({ goal, goalEnd }) => {
      const sceneStart = Math.max(0, goalEnd - REPLAY_WINDOW_MS);
      const startsAt = goalEnd + delay;
      delay += (goalEnd - sceneStart) / REPLAY_SPEED;
      return { goal, goalEnd, sceneStart, startsAt, endsAt: goalEnd + delay, delay };
    });

  return (elapsedMs) => {
    const elapsed = Math.max(0, elapsedMs);
    let insertedTime = 0;

    for (const replay of replays) {
      if (elapsed < replay.startsAt) break;
      if (elapsed < replay.endsAt) {
        return {
          // Aynı anda başlayan sıradaki canlı eylem tekrar bitince devreye girer.
          liveTimeMs: replay.goalEnd - Math.min(0.001, (replay.goalEnd - replay.goal.t) / 2),
          sceneTimeMs: replay.sceneStart + (elapsed - replay.startsAt) * REPLAY_SPEED,
          replayGoal: replay.goal,
        };
      }
      insertedTime = replay.delay;
    }

    const liveTimeMs = Math.min(script.durationMs, elapsed - insertedTime);
    return { liveTimeMs, sceneTimeMs: liveTimeMs };
  };
}

/** Canlı saat ilerlerken gol sevincinin son bölümünde şutun tekrarını göster. */
export function cinematicReplayAt(celebration: ScriptAction | undefined, goal: ScriptAction | undefined, timeMs: number) {
  if (celebration?.kind !== "celebration" || goal?.kind !== "goal") return;
  const start = celebration.t + celebration.duration * 0.4;
  const remaining = celebration.t + celebration.duration - start;
  if (timeMs < start || timeMs >= start + remaining) return;
  const end = Math.min(celebration.t, goal.t + goal.duration);
  const sceneStart = Math.max(0, end - REPLAY_WINDOW_MS, goal.t + Math.min(150, goal.duration / 2) - remaining * REPLAY_SPEED);
  return { goal, sceneTimeMs: sceneStart + (timeMs - start) * REPLAY_SPEED };
}

const goalCameraKinds = new Set(["shot", "header", "goal", "penalty", "penalty_missed"]);

export function cameraCues(script: MatchScript) {
  let previousGoal: ScriptAction | undefined;
  let end: -1 | 1 | undefined;
  const cues = new Map<ScriptAction, { end?: -1 | 1; previousGoal?: ScriptAction }>();
  for (const action of script.actions) {
    if (goalCameraKinds.has(action.kind) && action.side) end = action.side === "home" ? 1 : -1;
    if (action.kind === "goal") previousGoal = action;
    cues.set(action, { end, previousGoal });
  }
  return cues;
}
