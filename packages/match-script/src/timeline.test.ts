import { describe, expect, it } from "vitest";
import { actionAt, ballProgress, DEMO_SCRIPT, validateScript } from "./index";
import type { ScriptAction } from "./types";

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

describe("top ilerlemesi", () => {
  const pass = { ...DEMO_SCRIPT.actions.find((a) => a.kind === "pass")!, t: 1000, duration: 1000 } as ScriptAction;

  it("hazırlık boyunca 0, sonra uçuş süresine göre 0–1 arası ilerler", () => {
    const withWindup = { ...pass, windupMs: 400 };
    expect(ballProgress(withWindup, 1200)).toBe(0);
    expect(ballProgress(withWindup, 1400)).toBe(0);
    expect(ballProgress(withWindup, 1700)).toBeCloseTo(0.5);
    expect(ballProgress(withWindup, 2400)).toBe(1);
    expect(ballProgress(pass, 1250)).toBeCloseTo(0.25);
  });

  it("hazırlık eylem süresini doldurunca NaN değil, hazırlık bitince 1 verir", () => {
    for (const windupMs of [1000, 1200]) {
      const action = { ...pass, windupMs };
      expect(ballProgress(action, 1500)).toBe(0);
      expect(ballProgress(action, 1000 + windupMs)).toBe(1);
      expect(ballProgress(action, 3000)).toBe(1);
    }
  });
});
