import { describe, expect, it } from "vitest";
import { FORMATIONS, defaultRoleForPosition, STARTING_ATTRIBUTES, type Formation, type Player, type Position } from "@futballion/shared";
import { chooseLineup, chooseTactic } from "./index";

function player(id: string, position: Position, overrides: Partial<Player> = {}): Player {
  return {
    id, position, role: defaultRoleForPosition(position), clubId: "fictional-club", firstName: "Ayın", lastName: "Yelova",
    age: 24, shirtNumber: 1, appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
    attributes: { ...STARTING_ATTRIBUTES }, condition: 100, morale: 70,
    injury: null, suspensionMatches: 0, yellowCards: 0, salary: 0, contractYears: 1,
    ...overrides,
  };
}

function squad(): Player[] {
  const positions: Position[] = ["GK", "GK", ...Array<Position>(5).fill("DF"),
    ...Array<Position>(5).fill("MF"), ...Array<Position>(3).fill("FW")];
  return positions.map((position, index) => player(String(index), position));
}

const expectedCounts: Record<Formation, number[]> = {
  "4-1-4-1": [4, 5, 1], "4-1-2-1-2": [4, 4, 2], "5-4-1": [5, 4, 1], "3-4-2-1": [3, 6, 1],
  "4-4-2": [4, 4, 2], "4-3-3": [4, 3, 3], "4-2-3-1": [4, 5, 1],
  "3-5-2": [3, 5, 2], "5-3-2": [5, 3, 2], "4-5-1": [4, 5, 1], "3-4-3": [3, 4, 3],
};

describe("chooseLineup", () => {
  it.each(FORMATIONS)("%s için diziliş sırasıyla 11 ayrı oyuncu seçer", (formation) => {
    const players = squad();
    const lineup = chooseLineup(players, formation);
    expect(new Set(lineup.map(({ id }) => id)).size).toBe(11);
    expect(lineup.map(({ position }) => position)).toEqual([
      "GK", ...(["DF", "MF", "FW"] as const).flatMap((position, index) =>
        Array<Position>(expectedCounts[formation][index]!).fill(position)),
    ]);
    expect(lineup.filter(({ id }) => players.find((p) => p.id === id)?.position === "GK")).toHaveLength(1);
  });

  it("sakat, cezalı ve kondisyonu 40'ın altında olan oyuncuları eler", () => {
    const attributes = { ...STARTING_ATTRIBUTES, tackling: 100, marking: 100 };
    const lineup = chooseLineup([
      ...squad(),
      player("injured", "DF", { attributes, injury: { matchesRemaining: 1 } }),
      player("suspended", "DF", { attributes, suspensionMatches: 1 }),
      player("tired", "DF", { attributes, condition: 39 }),
      player("fit", "DF", { attributes, condition: 40 }),
    ], "4-4-2");
    const ids = lineup.map(({ id }) => id);
    expect(ids).toContain("fit");
    for (const id of ["injured", "suspended", "tired"]) expect(ids).not.toContain(id);
  });

  it("doğal mevkileri doldurur ve boş yeri hedef mevki puanına göre tamamlar", () => {
    const players = squad().filter(({ position }) => position !== "FW");
    const lineup = chooseLineup([
      ...players,
      player("finisher", "DF", { attributes: { ...STARTING_ATTRIBUTES, finishing: 100 } }),
    ], "4-4-2");
    expect(lineup[9]).toMatchObject({ id: "finisher", position: "FW", rating: 65 });
    expect(lineup.slice(1, 5).map(({ id }) => id)).toEqual(["2", "3", "4", "5"]);
    expect(lineup).toHaveLength(11);
  });

  it("uygun kaleci yoksa bir saha oyuncusunu kaleye geçirir", () => {
    const lineup = chooseLineup(squad().filter(({ position }) => position !== "GK"), "4-4-2");
    expect(lineup).toHaveLength(11);
    expect(lineup.filter(({ position }) => position === "GK")).toHaveLength(1);
    expect(lineup[0]?.position).toBe("GK");
  });

  it("uygun oyuncu sayısı 11'in altındaysa hata verir", () => {
    expect(() => chooseLineup(squad().slice(0, 10), "4-4-2")).toThrow("en az 11");
  });

  it("kondisyon, yaş ve özellikleri motora aktarır (insan kadrosuyla aynı kurallar)", () => {
    const players = squad().map((p, index) => ({ ...p, condition: 45 + index, age: 18 + index }));
    const lineup = chooseLineup(players, "4-4-2");
    for (const selected of lineup) {
      const source = players.find(({ id }) => id === selected.id)!;
      expect(selected).toMatchObject({ condition: source.condition, age: source.age, attributes: source.attributes });
    }
  });
});

describe("chooseTactic", () => {
  it("1000 tohumda güçlü takım daha çok hücum, zayıf takım daha çok savunma seçer", () => {
    const strong = Array.from({ length: 1000 }, (_, seed) => chooseTactic(75, 50, seed).style);
    const weak = Array.from({ length: 1000 }, (_, seed) => chooseTactic(50, 75, seed).style);
    expect(strong.filter((style) => style === "attacking").length)
      .toBeGreaterThan(weak.filter((style) => style === "attacking").length);
    expect(weak.filter((style) => style === "defensive").length)
      .toBeGreaterThan(strong.filter((style) => style === "defensive").length);
    expect(new Set(strong).size).toBe(3);
    expect(new Set(weak).size).toBe(3);
  });

  it("aynı güçler ve tohumla aynı talimatları döndürür", () => {
    expect(chooseTactic(75, 50, 26)).toEqual(chooseTactic(75, 50, 26));
  });
});
