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

  it("aynı anda başlayan eylemlerden sonuncusunu döndürür", () => {
    const first = { ...DEMO_SCRIPT.actions[0]!, t: 100 };
    const last = { ...first, id: "last" };
    const next = { ...first, id: "next", t: 300 };
    const script = { ...DEMO_SCRIPT, actions: [first, last, next] };
    expect(actionAt(script, 99)).toBeUndefined();
    expect(actionAt(script, 100)).toBe(last);
    expect(actionAt(script, 299)).toBe(last);
    expect(actionAt(script, 300)).toBe(next);
  });
});
