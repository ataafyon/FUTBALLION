import { DEMO_SCRIPT, type ActionKind, type MatchScript, type ScriptAction } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { commentaryFor, createCommentaryRng } from "./index";
import { LIVE_TEMPLATES } from "./live-templates";

const sample = DEMO_SCRIPT.actions[0]!;

function withActions(...actions: ScriptAction[]): MatchScript {
  return { ...DEMO_SCRIPT, actions };
}

describe("commentaryFor", () => {
  it("örnek senaryoda aynı tohumla sıradan bağımsız ve süreye sığan anlatım üretir", () => {
    const rng = createCommentaryRng(159);
    const actions = DEMO_SCRIPT.actions;
    const lines = actions.map((action) => commentaryFor(action, DEMO_SCRIPT, rng));
    const reversed = [...actions].reverse().map((action) => commentaryFor(action, DEMO_SCRIPT, createCommentaryRng(159)));
    expect(reversed.reverse()).toEqual(lines);

    for (const [index, action] of actions.entries()) {
      const line = lines[index]!;
      expect(line).toBeTruthy();
      expect(line).not.toBe(lines[index - 1]);
      expect(line.split(/\s+/u).length).toBeLessThanOrEqual(Math.floor(action.duration * 3 / 1000));
    }
  });

  it("her eylem için tohuma göre en az altı seçenek üretir", () => {
    for (const kind of Object.keys(LIVE_TEMPLATES) as ActionKind[]) {
      const action = { ...sample, kind, duration: 12_000 };
      const script = withActions(action);
      const variants = new Set(Array.from({ length: 80 }, (_, seed) =>
        commentaryFor(action, script, createCommentaryRng(seed)),
      ));
      expect(variants.size, kind).toBeGreaterThanOrEqual(6);
    }
  });

  it("uzun eylemde oyuncu, takım, dakika ve skoru kullanır", () => {
    const action = { ...sample, kind: "header" as const, duration: 6_000 };
    const line = commentaryFor(action, withActions(action), () => 0.4);
    expect(line).toContain("Polat kafayı vuruyor!");
    expect(line).toContain("1. dakika.");
    expect(line).toContain("Yıldızspor 0-0.");
  });

  it("skor ve önceki gollerden golün bağlamını çıkarır", () => {
    const goals = [
      { actor: "away-10", side: "away", score: { home: 0, away: 1 }, minute: 10 },
      { actor: "home-10", side: "home", score: { home: 1, away: 1 }, minute: 20 },
      { actor: "home-10", side: "home", score: { home: 2, away: 1 }, minute: 30 },
      { actor: "home-10", side: "home", score: { home: 3, away: 1 }, minute: 40 },
      { actor: "away-10", side: "away", score: { home: 3, away: 2 }, minute: 92 },
    ] satisfies Partial<ScriptAction>[];
    const actions = goals.map((goal, index): ScriptAction => ({
      ...sample, ...goal, kind: "goal", id: `gol-${index}`, t: index * 1200,
    }));
    const script = withActions(...actions);
    const lines = actions.map((action) => commentaryFor(action, script, () => 0));
    for (const [index, phrase] of [
      "Eşitlik bozuldu!", "Skor eşitlendi!", "Geri dönüş!", "Hat-trick!", "Son anda!",
    ].entries()) {
      expect(lines[index]).toContain(phrase);
    }
  });

  it("çok kısa ve peş peşe gelen aynı eylemlerde bile cümleyi tekrar etmez", () => {
    const actions = Array.from({ length: 5 }, (_, index): ScriptAction => ({
      ...sample, kind: "pass", id: `pas-${index}`, t: index * 350, duration: 350,
    }));
    const script = withActions(...actions);
    expect(actions.map((action) => commentaryFor(action, script, () => 0))).toEqual([
      "Pas!", "Aktardı!", "Pas!", "Aktardı!", "Pas!",
    ]);
  });
});
