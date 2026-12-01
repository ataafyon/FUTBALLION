import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { audioActionAt, soundEffects } from "./timing";

describe("match audio timing", () => {
  it("switches commentary and effects at each action start", () => {
    for (const [index, action] of DEMO_SCRIPT.actions.entries()) {
      expect(audioActionAt(DEMO_SCRIPT, action.t - 1)).toBe(DEMO_SCRIPT.actions[index - 1]);
      expect(audioActionAt(DEMO_SCRIPT, action.t)).toBe(action);
    }
  });

  it("uses the latest action after a skipped frame or seek", () => {
    const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
    expect(audioActionAt(DEMO_SCRIPT, goal.t + 100)).toBe(goal);
    expect(audioActionAt(DEMO_SCRIPT, DEMO_SCRIPT.durationMs + 1)).toBeUndefined();
    expect(audioActionAt(DEMO_SCRIPT, Number.NaN)).toBeUndefined();
  });

  it("sessiz pas sırasında spiker ve efekt başlatmaz", () => {
    const actions = DEMO_SCRIPT.actions.map((action) =>
      action.kind === "pass" ? { ...action, highlight: false, commentary: "" } : action);
    const pass = actions.find((action) => action.kind === "pass")!;
    expect(audioActionAt({ ...DEMO_SCRIPT, actions }, pass.t)).toBeUndefined();
  });

  it("assigns sound effects to the demo events", () => {
    expect(soundEffects("kickoff")).toEqual(["whistle", "kick"]);
    expect(soundEffects("goal")).toEqual([]);
    expect(soundEffects("celebration")).toEqual([]);
    expect(soundEffects("foul")).toEqual(["whistle"]);
    expect(soundEffects("half_time")).toEqual(["whistle-half"]);
    expect(soundEffects("full_time")).toEqual(["whistle-end"]);
    expect(soundEffects("shot")).toEqual(["kick"]);
    expect(soundEffects("save")).toEqual([]);
  });
});
