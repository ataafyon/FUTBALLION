import { describe, expect, it } from "vitest";
import { actionAt, DEMO_SCRIPT, validateScript } from "./index";

describe("maç senaryosu", () => {
  it("örnek senaryo sözleşmeye uyar", () => {
    expect(validateScript(DEMO_SCRIPT)).toEqual([]);
    expect(DEMO_SCRIPT.players).toHaveLength(22);
  });

  it("verilen anda süren eylemi bulur", () => {
    const goal = DEMO_SCRIPT.actions.find((a) => a.kind === "goal")!;
    expect(actionAt(DEMO_SCRIPT, goal.t + 10)?.kind).toBe("goal");
    expect(actionAt(DEMO_SCRIPT, -1)).toBeUndefined();
    expect(goal.score).toEqual({ home: 1, away: 0 });
  });

  it("bozuk senaryoyu yakalar", () => {
    const broken = { ...DEMO_SCRIPT, actions: [{ ...DEMO_SCRIPT.actions[0]!, actor: "yok", commentary: " " }] };
    expect(validateScript(broken)).toHaveLength(2);
  });
});
