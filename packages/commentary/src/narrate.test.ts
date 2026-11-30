import { DEMO_SCRIPT, validateScript } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { narrateScript } from "./narrate";

describe("narrateScript", () => {
  const narrated = narrateScript(DEMO_SCRIPT, 42);
  const highlights = narrated.actions.filter(({ highlight }) => highlight);

  it("sakin eylemlere dokunmaz, önemli anlara boş olmayan cümle yazar", () => {
    expect(validateScript(narrated)).toEqual([]);
    narrated.actions.forEach((action, index) => {
      if (!action.highlight) expect(action).toBe(DEMO_SCRIPT.actions[index]);
    });
  });

  it("aktörü olan anda oyuncunun adını kullanır", () => {
    const names = new Map(DEMO_SCRIPT.players.map(({ id, name }) => [id, name]));
    for (const action of highlights.filter(({ actor, kind }) => actor && kind !== "goal")) {
      expect(action.commentary).toContain(names.get(action.actor!)!);
    }
  });

  it("gol cümlesi dakika, golcü ve yeni skoru içerir", () => {
    const goal = highlights.find(({ kind }) => kind === "goal")!;
    const scorer = DEMO_SCRIPT.players.find(({ id }) => id === goal.actor)!.name;
    expect(goal.commentary).toBe(`GOOOL! ${goal.minute}' ${scorer}! Skor ${goal.score.home}-${goal.score.away} oldu.`);
  });

  it("art arda aynı cümle yok; aynı seed aynı sonuç, farklı seed farklı seçim", () => {
    for (let i = 1; i < highlights.length; i++) expect(highlights[i]!.commentary).not.toBe(highlights[i - 1]!.commentary);
    expect(narrateScript(DEMO_SCRIPT, 42)).toEqual(narrated);
    const other = narrateScript(DEMO_SCRIPT, 7).actions.map(({ commentary }) => commentary);
    expect(other).not.toEqual(narrated.actions.map(({ commentary }) => commentary));
  });
});
