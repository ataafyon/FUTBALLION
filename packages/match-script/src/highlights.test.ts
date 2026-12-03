import { expect, it } from "vitest";
import { DEMO_SCRIPT } from "./demo";
import { GOAL_CLIP_MS, matchClips } from "./highlights";

it("her gol için yalnızca 15 saniyelik gol çevresini seçer", () => {
  const goals = DEMO_SCRIPT.actions.filter(({ kind }) => kind === "goal");
  const clips = matchClips(DEMO_SCRIPT, "goals");
  expect(goals.length).toBeGreaterThan(0);
  expect(clips.map(({ goal }) => goal)).toEqual(goals);
  expect(clips.reduce((sum, { start, end }) => sum + end - start, 0)).toBe(goals.length * GOAL_CLIP_MS);
  for (const { start, end, goal } of clips) {
    expect(start).toBeLessThanOrEqual(goal!.t);
    expect(end).toBeGreaterThanOrEqual(goal!.t + goal!.duration);
  }
  expect(matchClips({ ...DEMO_SCRIPT, actions: DEMO_SCRIPT.actions.filter(({ kind }) => kind !== "goal") }, "goals")).toEqual([]);
});
