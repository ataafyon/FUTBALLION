import { describe, expect, it } from "vitest";
import { actionAt, DEMO_SCRIPT } from "@futballion/match-script";
import { cameraCues, cinematicReplayAt, createCameraTimeline } from "./replay-timeline";

describe("gol tekrarı", () => {
  const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
  const goalEnd = goal.t + goal.duration;

  it("demo golünün son altı saniyesini yarı hızda oynatır ve canlı akışı sürdürür", () => {
    const frameAt = createCameraTimeline(DEMO_SCRIPT);
    expect(frameAt(goal.t)).toEqual({ liveTimeMs: goal.t, sceneTimeMs: goal.t });

    const start = frameAt(goalEnd);
    expect(start.replayGoal).toBe(goal);
    expect(start.sceneTimeMs).toBe(goalEnd - 6000);
    expect(actionAt(DEMO_SCRIPT, start.liveTimeMs)).toBe(goal);
    expect(frameAt(goalEnd + 2000).sceneTimeMs).toBe(start.sceneTimeMs + 1000);
    expect(frameAt(goalEnd + 2000).liveTimeMs).toBe(start.liveTimeMs);

    expect(frameAt(goalEnd + 12000)).toEqual({ liveTimeMs: goalEnd, sceneTimeMs: goalEnd });
    expect(actionAt(DEMO_SCRIPT, frameAt(goalEnd + 12000).liveTimeMs)?.kind).toBe("celebration");
  });

  it("erken gollerde saha saatini sıfırdan başlatır ve sonraki gollere süreyi taşır", () => {
    const frameAt = createCameraTimeline({
      ...DEMO_SCRIPT,
      actions: [{ ...goal, t: 0 }, goal],
    });
    expect(frameAt(goal.duration).sceneTimeMs).toBe(0);
    expect(frameAt(goal.duration * 3).liveTimeMs).toBe(goal.duration);
    expect(frameAt(goalEnd + goal.duration * 2).replayGoal).toBe(goal);
  });

  it("golsüz senaryoda sahne ve canlı zamanını birlikte ilerletir", () => {
    const frameAt = createCameraTimeline({ ...DEMO_SCRIPT, actions: [] });
    expect(frameAt(500)).toEqual({ liveTimeMs: 500, sceneTimeMs: 500 });
  });
});

it("gol sevinci sırasında yalnızca oynanmış şutu yarı hızda gösterir ve kaleyi hatırlar", () => {
  const celebration = DEMO_SCRIPT.actions.find((action) => action.kind === "celebration")!;
  const { previousGoal, end } = cameraCues(DEMO_SCRIPT).get(celebration)!;
  expect(end).toBe(previousGoal?.side === "home" ? 1 : -1);
  const start = celebration.t + celebration.duration * 0.4;
  expect(cinematicReplayAt(celebration, previousGoal, start - 1)).toBeUndefined();
  const first = cinematicReplayAt(celebration, previousGoal, start)!;
  expect(first.sceneTimeMs).toBeLessThan(previousGoal!.t);
  expect(cinematicReplayAt(celebration, previousGoal, start + 100)?.sceneTimeMs).toBe(first.sceneTimeMs + 50);
  expect(cinematicReplayAt(celebration, previousGoal, celebration.t + celebration.duration)).toBeUndefined();
});
