import { DEMO_SCRIPT, GOAL_CLIP_MS, matchClips } from "@futballion/match-script";
import { expect, it } from "vitest";
import { goalClip } from "./goal-clip";

it("seçilen golü 15 saniyelik sıfır tabanlı bir senaryoya taşır", () => {
  const selected = matchClips(DEMO_SCRIPT, "goals")[0]!;
  const clip = goalClip(DEMO_SCRIPT, 1)!;
  expect(clip.durationMs).toBe(GOAL_CLIP_MS);
  expect(clip.actions.find((action) => action.kind === "goal")?.id).toBe(selected.goal?.id);
  expect(clip.actions.every((action) => action.t >= 0 && action.t + action.duration <= GOAL_CLIP_MS)).toBe(true);
  expect(clip.actions.length).toBeLessThan(DEMO_SCRIPT.actions.length);
  expect(goalClip(DEMO_SCRIPT, 1000)).toBeNull();
});
