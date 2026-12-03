import { DEMO_SCRIPT } from "@futballion/match-script";
import { expect, it } from "vitest";
import { summaryTimeline } from "./summary-playback";

it("canlı özet hazırlığa geçmeden yayını bekler ve yayın sınırını geçmez", () => {
  const event = DEMO_SCRIPT.actions.find(({ highlight, t }) => highlight && t > 20_000)!;
  const script = { ...DEMO_SCRIPT, actions: [event] };
  const read = summaryTimeline(script, "highlights", { from: 0, rate: 4, availableFrom: 0, growing: true });
  expect(read(event.t - 1)).toMatchObject({ awaitingHighlight: true, liveTimeMs: 0 });
  expect(read(event.t).jump).toContain("→");
  for (let time = 0; time <= event.t + event.duration + 12_000; time += 100) {
    expect(read(time).sceneTimeMs).toBeLessThanOrEqual(time);
  }
});

it("gol kesitinden sonra yavaş çekim tekrarı gösterir", () => {
  const goal = DEMO_SCRIPT.actions.find(({ kind }) => kind === "goal")!;
  const read = summaryTimeline({ ...DEMO_SCRIPT, actions: [goal] }, "goals", {
    from: 0, rate: 1, availableFrom: Infinity, growing: false,
  });
  expect(read(14_999).replayGoal).toBeUndefined();
  expect(read(15_000).replayGoal).toBe(goal);
  expect(read(27_001).ended).toBe(true);
});
