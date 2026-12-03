import { matchClips, matchTimeAt, type MatchScript, type SummaryMode } from "@futballion/match-script";
import { REPLAY_SPEED, REPLAY_WINDOW_MS, type CameraFrame } from "../../match-3d/camera/replay-timeline";

export type ViewingMode = "full" | SummaryMode;
export type SummaryFrame = CameraFrame & { awaitingHighlight?: boolean; jump?: string; ended?: boolean };

export function summaryTimeline(script: MatchScript, mode: SummaryMode, {
  from, rate, availableFrom, growing,
}: { from: number; rate: number; availableFrom: number; growing: boolean }) {
  const clips = matchClips(script, mode).filter(({ end }) => end > from);
  const minute = (position: number) => {
    const { minute } = matchTimeAt(script, position);
    if (script.actions.some((action) => action.kind === "extra_time")) return minute;
    return minute > 90 ? `90+${minute - 90}` : minute;
  };

  return (elapsed: number): SummaryFrame => {
    const limit = Math.min(script.durationMs, availableFrom + elapsed);
    let cursor = 0;
    let previous = from;
    const frame = (position: number) => ({
      liveTimeMs: Math.min(limit, position), sceneTimeMs: Math.min(limit, position),
    });
    for (const clip of clips) {
      const start = Math.max(clip.start, from);
      // Canlıda hazırlık da ancak ilgili an yayına girdikten sonra oynar.
      const readyAt = Math.max(cursor, clip.revealAt - availableFrom);
      if (elapsed < readyAt) return { ...frame(previous), awaitingHighlight: true };
      const jump = mode === "highlights" && clip.start > previous + 1;
      const startsAt = readyAt + (jump ? 750 : 0);
      if (elapsed < startsAt) {
        return { ...frame(previous), jump: `⏭ ${minute(previous)}' → ${minute(start)}'` };
      }
      const end = clip.end - 0.001;
      const endsAt = Math.max(startsAt + (clip.end - start) / rate, clip.end - availableFrom);
      if (elapsed < endsAt) return frame(Math.min(end, start + (elapsed - startsAt) * rate));
      cursor = endsAt;
      previous = end;

      const goal = clip.goal;
      if (goal && goal.t >= start) {
        const goalEnd = goal.t + goal.duration;
        const replayStart = Math.max(start, goalEnd - REPLAY_WINDOW_MS);
        cursor += (goalEnd - replayStart) / REPLAY_SPEED;
        if (elapsed < cursor) {
          return { ...frame(end), sceneTimeMs: replayStart + (elapsed - endsAt) * REPLAY_SPEED, replayGoal: goal };
        }
      }
    }
    return growing || limit < script.durationMs
      ? { ...frame(previous), awaitingHighlight: true }
      : { ...frame(script.durationMs), ended: true };
  };
}
