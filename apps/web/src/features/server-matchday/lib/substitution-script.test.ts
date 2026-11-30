import { positionsAt } from "@futballion/match-motion";
import { DEMO_SCRIPT, validateScript } from "@futballion/match-script";
import { expect, it } from "vitest";
import { displaySeed, prepareMatchScript } from "../../live-match-data/script";

it("sakatlık sonrası değişikliği canlı maçta oynatır ve giren oyuncunun golünü gösterir", () => {
  const { script } = prepareMatchScript("maç", displaySeed("maç"), {
    homeTeamId: "ev", awayTeamId: "deplasman", homeGoals: 1, awayGoals: 0,
    lineups: { home: { formation: "4-4-2", playerIds: ["kaleci", "çıkan"] } },
    substitutes: { giren: { name: "Yamaç", number: 14 } },
    events: [
      { minute: 60, type: "injury", teamId: "ev", playerId: "çıkan" },
      { minute: 60, type: "substitution", teamId: "ev", playerId: "çıkan", replacementId: "giren" },
      { minute: 70, type: "goal", teamId: "ev", playerId: "giren" },
    ],
  }, DEMO_SCRIPT, []);
  const changes = script.actions.filter(({ kind }) => kind === "substitution");
  expect(changes).toHaveLength(1);
  const change = changes[0]!;
  expect(change).toMatchObject({ minute: 60, actor: "çıkan", target: "giren" });
  expect(script.players.find(({ id }) => id === "giren")).toMatchObject({ name: "Yamaç", number: 14, role: "DF" });
  expect(script.actions.find(({ kind }) => kind === "goal")?.actor).toBe("giren");
  expect(positionsAt(script, change.t).players.giren!.y).toBeLessThan(0);
  const after = positionsAt(script, change.t + change.duration).players;
  expect(after["çıkan"]!.y).toBeLessThan(0);
  expect(after.giren!.y).toBeGreaterThan(0);
  expect(validateScript(script)).toEqual([]);
});
