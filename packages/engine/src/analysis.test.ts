import { FORMATION_SLOTS, STARTING_ATTRIBUTES, mirrorZone, roleLine, type Role, type Zone } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { EXPECTED_THREAT, XT_BASELINE, controlShares, corridorOf } from "./analysis";
import { createMatchState, finishMatch, simulateHalf, simulateMatchWithTactics, simulateSegment, type MatchState } from "./simulate";
import type { SimulationEvent } from "./set-pieces";
import type { MatchSide } from "./tactics";

function side(id: string, roles: Partial<Record<number, Role>> = {}, rating = 50): MatchSide {
  return {
    formation: "4-4-2",
    team: {
      id, name: id,
      lineup: FORMATION_SLOTS["4-4-2"].map((slot, index) => {
        const role = roles[index] ?? slot.role;
        return {
          id: `${id}-${index}`, name: `Oyuncu ${index + 1}`, role, position: roleLine(role),
          rating, attributes: STARTING_ATTRIBUTES,
        };
      }),
    },
  };
}

const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];
const home = side("ev");
const away = side("dep", {}, 58);

/** Açık oyun atağı = duran toptan gelmeyen her pozisyon ve gol olayı (motor her atağa tam bir olay yazar). */
function openPlay(events: readonly SimulationEvent[], teamId: string) {
  return events.filter((event) => event.teamId === teamId && !event.setPiece &&
    (event.type === "chance" || event.type === "goal"));
}

describe("maç analizi (GEL-05)", () => {
  it("aynı seed ile hep aynı; yarılara veya 15 dakikalık parçalara bölünse de birebir aynı", () => {
    for (const seed of SEEDS) {
      const full = simulateMatchWithTactics(home, away, seed);
      expect(simulateMatchWithTactics(home, away, seed).analysis).toEqual(full.analysis);

      let state = createMatchState(home, away, seed);
      const events: SimulationEvent[] = [];
      for (let segment = 1; segment <= 6; segment++) {
        const part = simulateSegment(state, {}, {}, segment);
        events.push(...part.events);
        state = JSON.parse(JSON.stringify(part.nextState)) as MatchState;
      }
      expect(finishMatch(state, events).analysis).toEqual(full.analysis);

      const first = simulateHalf(createMatchState(home, away, seed));
      const second = simulateHalf(JSON.parse(JSON.stringify(first.nextState)) as MatchState);
      expect(finishMatch(second.nextState, [...first.events, ...second.events]).analysis).toEqual(full.analysis);
    }
  });

  it("bölge hakimiyeti 30 bölge, her biri 0–1 arasında", () => {
    const { analysis } = simulateMatchWithTactics(home, away, 4);
    expect(analysis!.zoneControl).toHaveLength(30);
    for (const value of analysis!.zoneControl) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("aynı güçteki iki takımda bir bölgenin payı ile aynasının payı toplamı 1'dir", () => {
    const zones = Array.from({ length: 30 }, (_, index) => ({ attack: 10 + index, defense: 40 - index }));
    const shares = controlShares(zones, zones);
    for (let index = 0; index < 30; index++) {
      const zone: Zone = { band: Math.floor(index / 5) as Zone["band"], lane: (index % 5) as Zone["lane"] };
      const mirror = mirrorZone(zone);
      expect(shares[index]! + shares[mirror.band * 5 + mirror.lane]!).toBeCloseTo(1, 10);
    }
    expect(controlShares(zones.map(() => ({ attack: 0, defense: 0 })), zones.map(() => ({ attack: 0, defense: 0 }))))
      .toEqual(new Array(30).fill(0.5));
  });

  it("güçlü takım rakip yarı sahada daha fazla pay alır", () => {
    const strong = side("guclu", {}, 75);
    const weak = side("zayif", {}, 35);
    const { analysis } = simulateMatchWithTactics(strong, weak, 9);
    const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(average(analysis!.zoneControl)).toBeGreaterThan(0.5);
  });

  it("koridorlardaki atak sayısı açık oyun pozisyon ve gollerinin sayısına eşit; şut ≤ atak", () => {
    for (const seed of SEEDS) {
      const result = simulateMatchWithTactics(home, away, seed);
      const { corridors } = result.analysis!;
      for (const [key, teamId] of [["home", home.team.id], ["away", away.team.id]] as const) {
        const rows = Object.values(corridors[key]);
        const attacks = rows.reduce((sum, row) => sum + row.attacks, 0);
        expect(attacks).toBe(openPlay(result.events, teamId).length);
        for (const row of rows) expect(row.shots).toBeLessThanOrEqual(row.attacks);
        const openGoals = openPlay(result.events, teamId).filter(({ type }) => type === "goal").length;
        expect(rows.reduce((sum, row) => sum + row.shots, 0)).toBeGreaterThanOrEqual(openGoals);
      }
    }
  });

  it("koridor: lane 0–1 sol, 2 merkez, 3–4 sağ", () => {
    expect([0, 1, 2, 3, 4].map(corridorOf)).toEqual(["left", "left", "center", "right", "right"]);
  });

  it("rol uyumu: mevkisi dışında oynayan listelenir, yerinde oynayan listelenmez", () => {
    // 4-4-2'de son yer forvettir; oraya doğal stoper (CB) konur.
    const slots = FORMATION_SLOTS["4-4-2"];
    const strikerSlot = slots.length - 1;
    const misplaced = side("ev", { [strikerSlot]: "CB" });
    const { analysis } = simulateMatchWithTactics(misplaced, away, 3);
    expect(analysis!.roleFit.home).toEqual([
      expect.objectContaining({ playerId: `ev-${strikerSlot}`, role: "CB", slotRole: slots[strikerSlot]!.role }),
    ]);
    expect(analysis!.roleFit.home[0]!.fit).toBeLessThan(1);
    expect(analysis!.roleFit.away).toEqual([]);
  });

  it("xT tablosu motorun taban değerlerinden: rakip kaleye yaklaştıkça artar", () => {
    expect(EXPECTED_THREAT).toHaveLength(6);
    expect(EXPECTED_THREAT[5]).toBeCloseTo(XT_BASELINE.shotQuality, 10);
    expect(EXPECTED_THREAT[4]).toBeCloseTo(XT_BASELINE.shotQuality * XT_BASELINE.progress, 10);
    for (let band = 1; band < 6; band++) expect(EXPECTED_THREAT[band]).toBeGreaterThan(EXPECTED_THREAT[band - 1]!);
  });

  it("xT yalnızca sahaya çıkan oyunculara yazılır, kalecilere yazılmaz ve pozitiftir", () => {
    for (const seed of SEEDS) {
      const result = simulateMatchWithTactics(home, away, seed);
      const ids = new Set([...home.team.lineup, ...away.team.lineup].map((player) => player.id));
      for (const [id, value] of Object.entries(result.analysis!.threat)) {
        expect(ids.has(id)).toBe(true);
        expect(id.endsWith("-0")).toBe(false);
        expect(value).toBeGreaterThan(0);
      }
    }
  });

  it("analizden önce başlamış maçın kaydı (analiz alanı yok) yine de bitirilebilir", () => {
    const first = simulateHalf(createMatchState(home, away, 6));
    const legacy = JSON.parse(JSON.stringify(first.nextState)) as MatchState;
    delete legacy.analysis;
    const second = simulateHalf(legacy);
    const result = finishMatch(second.nextState, [...first.events, ...second.events]);
    expect(result.analysis!.zoneControl).toHaveLength(30);
    expect(result.homeGoals + result.awayGoals).toBe(simulateMatchWithTactics(home, away, 6).homeGoals
      + simulateMatchWithTactics(home, away, 6).awayGoals);
  });
});
