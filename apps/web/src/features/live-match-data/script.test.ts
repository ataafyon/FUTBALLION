import { DEMO_SCRIPT, validateScript } from "@futballion/match-script";
import type { MatchResult } from "@futballion/shared";
import { FORMATION_SLOTS } from "@futballion/shared";
import { zonePoint } from "../live-match/lib/zones";
import { describe, expect, it } from "vitest";
import { displaySeed, prepareMatchScript } from "./script";

const teams = { home: { ...DEMO_SCRIPT.home, name: "Ayazspor" }, away: DEMO_SCRIPT.away };
const result: MatchResult = {
  homeTeamId: "ev", awayTeamId: "dep", homeGoals: 1, awayGoals: 0,
  events: [{ minute: 42, type: "goal", teamId: "ev", playerId: "eski-oyuncu" }],
};

describe("prepareMatchScript", () => {
  it("sonuç beklenirken örnek senaryoyu maç kimliği ve kulüp adlarıyla sunar", () => {
    const { script, isDemo } = prepareMatchScript("maç", 169, null, teams, []);
    expect(isDemo).toBe(true);
    expect(script).toMatchObject({ matchId: "maç", ...teams });
    expect(script.players[0].home).toEqual(zonePoint({ band: 0, lane: 2 }, "home"));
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

it("kayıtlı dizilişte boş yerleri kaydırmadan rolleri ve bölgeleri kullanır", () => {
  const saved = {
    ...result,
    lineups: {
      home: { formation: "4-3-3" as const, playerIds: [null, "sol-bek", null, "stoper"] },
      away: { formation: "5-4-1" as const, playerIds: ["kaleci"] },
    },
  };
  const { script } = prepareMatchScript("maç", 169, saved, teams, []);
  expect(script.lineups).toEqual({
    home: { formation: "4-3-3", estimated: false },
    away: { formation: "5-4-1", estimated: false },
  });
  expect(script.players).toMatchObject([
    { id: "sol-bek", slotRole: "LB", home: zonePoint(FORMATION_SLOTS["4-3-3"][1].zone, "home") },
    { id: "stoper", slotRole: "CB", home: zonePoint(FORMATION_SLOTS["4-3-3"][3].zone, "home") },
    { id: "kaleci", slotRole: "GK", home: zonePoint({ band: 0, lane: 2 }, "away") },
  ]);
});

it("aynı dakikadaki iki atağın şutunu kendi bölgesinden başlatır", () => {
  const homeZone = { band: 4, lane: 0 } as const;
  const awayZone = { band: 5, lane: 3 } as const;
  const events = [
    { minute: 42, type: "goal", teamId: "ev", zone: homeZone },
    { minute: 42, type: "goal", teamId: "dep", zone: awayZone },
  ] as const;
  const { script } = prepareMatchScript("maç", 169, { ...result, awayGoals: 1, events: [...events] }, teams, []);
  const shots = script.actions.filter((action) => action.kind === "shot");
  expect(shots.map((shot) => shot.ball?.from)).toEqual([zonePoint(homeZone, "home"), zonePoint(awayZone, "away")]);
  for (const shot of shots) {
    const index = script.actions.indexOf(shot);
    expect(script.actions[index - 1].ball?.to).toEqual(shot.ball?.from);
    expect(script.actions[index - 2].ball?.to.y).toBe(shot.ball?.from.y);
  }
  expect(validateScript(script)).toEqual([]);
});

it("korneri ve kaçan penaltıyı motorun verdiği bölgelerden oynatır", () => {
  const corner = { band: 5, lane: 4 } as const;
  const penalty = { band: 5, lane: 2 } as const;
  const events = [
    { minute: 25, type: "corner", teamId: "ev", zone: corner, playerId: "kornerci" },
    { minute: 25, type: "goal", teamId: "ev", zone: penalty, setPiece: "corner" },
    { minute: 42, type: "penalty", teamId: "dep", zone: penalty, playerId: "penaltıcı" },
    { minute: 42, type: "penalty_missed", teamId: "dep", zone: penalty, playerId: "penaltıcı" },
  ] as const;
  const { script } = prepareMatchScript("maç", 169, { ...result, events: [...events] }, teams, []);
  expect(script.actions.find((action) => action.kind === "corner")).toMatchObject({
    actor: "kornerci", ball: { from: zonePoint(corner, "home"), to: zonePoint(penalty, "home") },
  });
  expect(script.actions.find((action) => action.kind === "penalty")).toMatchObject({
    actor: "penaltıcı", ball: { from: zonePoint(penalty, "away") },
  });
  expect(script.actions.find((action) => action.kind === "penalty_missed")).toMatchObject({
    side: "away", score: { home: 1, away: 0 },
  });
  expect(validateScript(script)).toEqual([]);
});

describe("görsel tohum", () => {
  it("maç kimliğinden kararlı ve 32 bit üretilir", () => {
    expect(displaySeed("abc")).toBe(displaySeed("abc"));
    expect(displaySeed("abc")).not.toBe(displaySeed("abd"));
    expect(displaySeed("abc")).toBeLessThan(2 ** 32);
  });
});
