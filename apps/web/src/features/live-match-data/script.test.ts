import { DEMO_SCRIPT, validateScript } from "@futballion/match-script";
import type { MatchResult } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { displaySeed, prepareMatchScript } from "./script";

const teams = { home: { ...DEMO_SCRIPT.home, name: "Ayazspor" }, away: DEMO_SCRIPT.away };
const result: MatchResult = {
  homeTeamId: "ev", awayTeamId: "dep", homeGoals: 1, awayGoals: 0,
  events: [{ minute: 42, type: "goal", teamId: "ev", playerId: "eski-oyuncu" }],
};

describe("prepareMatchScript", () => {
  it("sonuç beklenirken örnek senaryoyu maç kimliği ve kulüp adlarıyla sunar", () => {
    expect(prepareMatchScript("maç", 169, null, teams, [])).toEqual({
      script: { ...DEMO_SCRIPT, matchId: "maç", ...teams }, isDemo: true,
    });
  });

  it("aynı sonuç ve seed için aynı senaryoyu üretip eski oyuncunun kimliğini korur", () => {
    const prepared = prepareMatchScript("maç", 169, result, teams, []);
    expect(prepared).toEqual(prepareMatchScript("maç", 169, result, teams, []));
    expect(prepared.isDemo).toBe(false);
    expect(validateScript(prepared.script)).toEqual([]);
    expect(prepared.script.actions.find((action) => action.kind === "goal")).toMatchObject({
      actor: "eski-oyuncu", minute: 42, score: { home: 1, away: 0 },
    });
  });
});

describe("görsel tohum", () => {
  it("maç kimliğinden kararlı ve 32 bit üretilir", () => {
    expect(displaySeed("abc")).toBe(displaySeed("abc"));
    expect(displaySeed("abc")).not.toBe(displaySeed("abd"));
    expect(displaySeed("abc")).toBeLessThan(2 ** 32);
  });
});
