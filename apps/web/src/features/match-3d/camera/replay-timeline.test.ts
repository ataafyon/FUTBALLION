import { describe, expect, it } from "vitest";
import { actionAt, DEMO_SCRIPT } from "@futballion/match-script";
import { createCameraTimeline } from "./replay-timeline";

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
