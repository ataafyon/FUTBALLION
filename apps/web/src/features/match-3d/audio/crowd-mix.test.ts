import type { MatchScript, ScriptAction } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { crowdBaseLevel, crowdLayer, crowdLevelAt, CROWD_BASE } from "./crowd-mix";

function action(t: number, kind: ScriptAction["kind"], side: "home" | "away" | null, score = { home: 0, away: 0 }): ScriptAction {
  return { id: `a${t}`, t, duration: 1000, minute: 1, kind, highlight: true, side, commentary: "", score };
}

const script = (actions: ScriptAction[]) => ({ matchId: "m1", actions, durationMs: 60_000 }) as unknown as MatchScript;

describe("crowdLevelAt", () => {
  const goal = script([action(0, "pass", "home"), action(10_000, "goal", "home", { home: 1, away: 0 })]);

  it("gol anında en az taban × 2; tezahürat bitince tabana döner", () => {
    const calm = crowdLevelAt(goal, 9_000);
    expect(crowdLevelAt(goal, 10_000)).toBeGreaterThanOrEqual(calm * 2);
    expect(crowdLevelAt(goal, 10_000 + 3_001)).toBeCloseTo(crowdBaseLevel(0.5, 1));
  });

  it("ev sahibi golü deplasman golünden daha güçlü", () => {
    const away = script([action(10_000, "goal", "away", { home: 0, away: 1 })]);
    expect(crowdLevelAt(goal, 10_000)).toBeGreaterThan(crowdLevelAt(away, 10_000));
    expect(crowdLevelAt(away, 10_000)).toBeGreaterThanOrEqual(crowdBaseLevel(0.5, 0) * 2);
  });
});

describe("crowdBaseLevel", () => {
  it("önemli ve yakın skorlu maçta daha yüksek, farklı skorda daha düşük", () => {
    expect(crowdBaseLevel(1, 0)).toBeGreaterThan(crowdBaseLevel(0.5, 0));
    expect(crowdBaseLevel(0.5, 0)).toBeGreaterThan(crowdBaseLevel(0.5, 3));
    expect(crowdBaseLevel(0.5, 2)).toBeCloseTo(CROWD_BASE);
  });
});

describe("crowdLayer", () => {
  it("atakta 'uuu', kaçan pozisyonda 'ooo', golde patlama", () => {
    expect(crowdLayer({ kind: "shot", side: "away" })?.layer).toBe("swell");
    expect(crowdLayer({ kind: "save", side: "home" })?.layer).toBe("groan");
    expect(crowdLayer({ kind: "miss", side: "home" })?.layer).toBe("groan");
    expect(crowdLayer({ kind: "goal", side: "home" })).toEqual({ layer: "roar", strength: 1 });
    expect(crowdLayer({ kind: "pass", side: "home" })).toBeUndefined();
  });
});
