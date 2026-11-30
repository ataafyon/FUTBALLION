import { DEMO_SCRIPT, validateScript } from "@futballion/match-script";
import type { MatchResult } from "@futballion/shared";
import { FORMATION_SLOTS } from "@futballion/shared";
import { zonePoint } from "../live-match/lib/zones";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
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
  expect(shots[0].ball?.from.y).toBe(12);
  expect(Math.hypot(105 - shots[0].ball!.from.x, 34 - shots[0].ball!.from.y)).toBeCloseTo(30);
  expect(shots[1].ball?.from).toEqual({ x: 8.75, y: 20.4 });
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
    actor: "kornerci", ball: { from: { x: 96.25, y: 61.2 }, to: { x: 96.25, y: 34 } },
  });
  expect(script.actions.find((action) => action.kind === "penalty")).toMatchObject({
    actor: "penaltıcı", ball: { from: { x: 11, y: 34 } },
  });
  expect(script.actions.find((action) => action.kind === "penalty_missed")).toMatchObject({
    side: "away", score: { home: 1, away: 0 },
  });
  expect(validateScript(script)).toEqual([]);
});

it("sekiz gerçek maçta blok boyunu, savunma genişliğini ve kaleciyi ölçer", () => {
  const rows = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, i) => ({
    id: player.id, club_id: team.id, last_name: player.name, shirt_number: i + 1, position: player.position,
  })));
  const lengths: number[] = [];
  const widths: number[] = [];
  const keeperDepths: number[] = [];
  let closePairs = 0;
  const stopped = new Set(["goal", "celebration", "half_time", "full_time", "miss", "penalty_missed",
    "foul", "yellow_card", "red_card", "injury", "offside", "substitution"]);

  for (let seed = 1; seed <= 8; seed++) {
    const simulated = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const { script } = prepareMatchScript(`m${seed}`, seed, simulated, teams, rows);
    expect(script.actions.filter(({ kind }) => kind === "goal").map(({ actor, minute }) => [actor, minute]))
      .toEqual(simulated.events.filter(({ type }) => type === "goal").map(({ playerId, minute }) => [playerId, minute]));
    expect(script.actions.at(-1)?.score).toEqual({ home: simulated.homeGoals, away: simulated.awayGoals });
    const squads = {
      home: script.players.filter(({ side }) => side === "home"),
      away: script.players.filter(({ side }) => side === "away"),
    };
    const removed = new Set<string>();
    let index = 0;
    for (let ms = 0; ms <= script.durationMs; ms += 100) {
      while (script.actions[index + 1]?.t <= ms) {
        const previous = script.actions[index++];
        if (previous.kind === "injury" && previous.actor) removed.add(previous.actor);
      }
      const action = script.actions[index];
      if (action.kind === "red_card" && action.actor) removed.add(action.actor);
      const { players } = positionsAt(script, ms);
      const live = !stopped.has(action.kind);
      const activeHome = squads.home.filter(({ id }) => !removed.has(id));
      const activeAway = squads.away.filter(({ id }) => !removed.has(id));
      for (const home of activeHome) {
        for (const away of activeAway) {
          if ((players[home.id].x - players[away.id].x) ** 2 + (players[home.id].y - players[away.id].y) ** 2 < 0.8 ** 2)
            closePairs++;
        }
      }
      for (const squad of [activeHome, activeAway]) {
        const side = squad[0]?.side;
        const keeper = squad.find(({ role }) => role === "GK");
        if (keeper) keeperDepths.push(side === "home" ? players[keeper.id].x : 105 - players[keeper.id].x);
        if (!live) continue;
        const outfield = squad.filter(({ role }) => role !== "GK").map(({ id }) => players[id]).filter(({ y }) => y >= 0 && y <= 68);
        const xs = outfield.map(({ x }) => x);
        lengths.push(Math.max(...xs) - Math.min(...xs));
        if (action.side && action.side !== side) {
          const ys = outfield.map(({ y }) => y);
          widths.push(Math.max(...ys) - Math.min(...ys));
        }
      }
    }
  }

  const percentile = (values: number[], fraction: number) =>
    values.sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
  const medianLength = percentile(lengths, 0.5);
  expect(medianLength).toBeGreaterThanOrEqual(28);
  expect(medianLength).toBeLessThanOrEqual(45);
  expect(percentile(lengths, 0.95)).toBeLessThanOrEqual(55);
  expect(percentile(widths, 0.5)).toBeLessThanOrEqual(45);
  expect(percentile(keeperDepths, 0.5)).toBeLessThanOrEqual(6);
  expect(keeperDepths.at(-1)).toBeLessThanOrEqual(16.5);
  expect(closePairs).toBe(0);
}, 30_000);

describe("görsel tohum", () => {
  it("maç kimliğinden kararlı ve 32 bit üretilir", () => {
    expect(displaySeed("abc")).toBe(displaySeed("abc"));
    expect(displaySeed("abc")).not.toBe(displaySeed("abd"));
    expect(displaySeed("abc")).toBeLessThan(2 ** 32);
  });
});
import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
