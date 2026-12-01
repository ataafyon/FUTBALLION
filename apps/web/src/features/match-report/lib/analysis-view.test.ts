import type { MatchAnalysis } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import {
  corridorRows, formatThreat, heatmapRows, roleFitRows, roleFitText, sidePlayerIds, strongestZones, topThreats,
  wholePercents, zoneName,
} from "./analysis-view";

function analysis(overrides: Partial<MatchAnalysis> = {}): MatchAnalysis {
  return {
    zoneControl: Array.from({ length: 30 }, (_, index) => index / 29),
    corridors: {
      home: { left: { attacks: 1, shots: 1 }, center: { attacks: 1, shots: 0 }, right: { attacks: 1, shots: 1 } },
      away: { left: { attacks: 0, shots: 0 }, center: { attacks: 0, shots: 0 }, right: { attacks: 0, shots: 0 } },
    },
    roleFit: { home: [{ playerId: "demir", role: "CB", slotRole: "ST", fit: 0.57 }], away: [] },
    threat: { a: 0.05, b: 0.12, c: 0.01, d: 0.3, x: 0.2 },
    ...overrides,
  };
}

describe("analiz görünümü", () => {
  it("bölge adı her takımın kendi bakışıyla: ev sahibinin rakip ceza sahası, deplasmanın kendi ceza sahasıdır", () => {
    const homeAttackingLeft = 5 * 5 + 0; // band 5, lane 0
    expect(zoneName("home", homeAttackingLeft)).toBe("Rakip ceza sahası · sol kanat");
    expect(zoneName("away", homeAttackingLeft)).toBe("Kendi ceza sahası · sağ kanat");
  });

  it("ısı haritası 5 koridor × 6 şerit; ev sahibi ve deplasman payı toplamı 100", () => {
    const rows = heatmapRows(analysis());
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(row).toHaveLength(6);
      for (const cell of row) expect(cell.home + cell.away).toBe(100);
    }
    expect(rows[0]![5]).toEqual({ index: 25, home: 86, away: 14 });
  });

  it("en üstün 3 bölge: ev sahibi için en yüksek pay, deplasman için en düşük ev sahibi payı", () => {
    const data = analysis();
    expect(strongestZones(data, "home").map(({ index }) => index)).toEqual([29, 28, 27]);
    expect(strongestZones(data, "away").map(({ index }) => index)).toEqual([0, 1, 2]);
    expect(strongestZones(data, "away")[0]).toEqual({ index: 0, name: "Rakip ceza sahası · sağ kanat", share: 100 });
  });

  it("yüzdeler her zaman toplam 100 eder; atak yoksa hepsi 0", () => {
    expect(wholePercents([1, 1, 1])).toEqual([34, 33, 33]);
    expect(wholePercents([2, 1, 0])).toEqual([67, 33, 0]);
    expect(wholePercents([0, 0, 0])).toEqual([0, 0, 0]);
    for (const counts of [[7, 5, 1], [3, 3, 4], [10, 0, 1], [1, 2, 3]]) {
      expect(wholePercents(counts).reduce((sum, value) => sum + value, 0)).toBe(100);
    }
    const rows = corridorRows(analysis(), "home");
    expect(rows.map(({ label, share, attacks, shots }) => [label, share, attacks, shots]))
      .toEqual([["Sol", 34, 1, 1], ["Merkez", 33, 1, 0], ["Sağ", 33, 1, 1]]);
  });

  it("rol uyumu cümlesi ve kaybedilen güç", () => {
    expect(roleFitText("Demir", "CB", "ST", 0.57)).toBe("Demir (CB) ST'de %57 uyumla oynadı");
    expect(roleFitRows(analysis(), "home", (id) => id === "demir" ? "Demir" : "?"))
      .toEqual([{ playerId: "demir", text: "Demir (CB) ST'de %57 uyumla oynadı", lostPower: 43 }]);
    expect(roleFitRows(analysis(), "away", () => "?")).toEqual([]);
  });

  it("en çok tehdit yaratan 3 oyuncu yalnızca o takımdan, büyükten küçüğe", () => {
    const names = (id: string) => id.toUpperCase();
    expect(topThreats(analysis(), new Set(["a", "b", "c", "d"]), names))
      .toEqual([{ playerId: "d", name: "D", value: 0.3 }, { playerId: "b", name: "B", value: 0.12 }, { playerId: "a", name: "A", value: 0.05 }]);
    expect(topThreats(analysis(), new Set(["x"]), names).map(({ playerId }) => playerId)).toEqual(["x"]);
    expect(formatThreat(0.123)).toBe("0,12 xT");
  });

  it("takım oyuncuları: kayıtlı ilk 11, takımın olayları, giren yedekler ve kadro", () => {
    const ids = sidePlayerIds({
      homeTeamId: "ev", awayTeamId: "dep",
      lineups: { home: { formation: "4-4-2", playerIds: ["e1", null, "e2"] } },
      events: [
        { minute: 10, type: "goal", teamId: "ev", playerId: "e3" },
        { minute: 60, type: "substitution", teamId: "ev", playerId: "e2", replacementId: "e9" },
        { minute: 70, type: "chance", teamId: "dep", playerId: "d1" },
      ],
    }, "home", [{ id: "e7" }]);
    expect([...ids].sort()).toEqual(["e1", "e2", "e3", "e7", "e9"]);
  });
});
