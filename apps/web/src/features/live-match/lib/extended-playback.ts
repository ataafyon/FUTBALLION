import type { MatchScript } from "@futballion/match-script";
import { createCameraTimeline } from "../../match-3d/camera/replay-timeline";
import type { Playback } from "./clock";

export function extendedTimeline(
  script: MatchScript, moments: readonly number[], playback: Playback, availableFrom: number,
  replays: boolean, growing: boolean,
) {
  let delay = 0;
  const momentsSet = new Set(moments);
  const spans = script.actions.filter((action) => momentsSet.has(action.t)).map(({ t, duration }) => {
    const span = { start: t, duration, stretchedStart: t + delay };
    delay += duration / 2;
    return span;
  });
  const toStretched = (position: number) => spans.reduce((time, { start, duration }) =>
    time + Math.min(duration, Math.max(0, position - start)) / 2, position);
  function toSource(position: number) {
    for (const { start, duration, stretchedStart } of spans) {
      if (position < stretchedStart) return position - (stretchedStart - start);
      if (position < stretchedStart + duration * 1.5) return start + (position - stretchedStart) / 1.5;
    }
    return position - delay;
  }

  const stretched = {
    ...script, durationMs: toStretched(script.durationMs),
    actions: replays ? script.actions.map((action) => {
      const t = toStretched(action.t);
      return { ...action, t, duration: toStretched(action.t + action.duration) - t };
    }) : [],
  };
  const originals = new Map(stretched.actions.map((action, index) => [action, script.actions[index]]));
  const read = createCameraTimeline(stretched, {
    from: toStretched(playback.position), rate: playback.rate, availableFrom: toStretched(availableFrom),
    waitForCelebration: growing,
  });
  return (elapsed: number) => {
    const frame = read(elapsed);
    return {
      liveTimeMs: toSource(frame.liveTimeMs),
      sceneTimeMs: toSource(frame.sceneTimeMs),
      replayGoal: frame.replayGoal && originals.get(frame.replayGoal),
    };
  };
}
