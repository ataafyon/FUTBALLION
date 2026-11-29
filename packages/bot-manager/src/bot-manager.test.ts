import { describe, expect, it } from "vitest";
import { FORMATIONS, FORMATION_SLOTS, roleLine, defaultRoleForPosition, STARTING_ATTRIBUTES, type Player, type Position } from "@futballion/shared";
import { arrangeSlots, bestSlotPlayer, chooseLineup, chooseTactic, selectFormation } from "./index";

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

describe("chooseLineup", () => {
  it.each(FORMATIONS)("%s için diziliş sırasıyla 11 ayrı oyuncu seçer", (formation) => {
    const players = squad();
    const lineup = chooseLineup(players, formation);
    expect(new Set(lineup.map(({ id }) => id)).size).toBe(11);
    expect(lineup.map(({ position }) => position)).toEqual(FORMATION_SLOTS[formation].map(({ role }) => roleLine(role)));
    expect(lineup.filter(({ id }) => players.find((p) => p.id === id)?.position === "GK")).toHaveLength(1);
  });

  it("uyumu, gücü ve kondisyonu birlikte değerlendirir", () => {
    const base = squad().map((p) => ({ ...p, condition: 95 }));
    const candidates = [
      ...base,
      player("sol-bek", "DF", { role: "LB", condition: 85 }),
      player("sol-kanat-bek", "DF", { role: "LWB" }),
      player("sakat", "DF", { role: "LB", injury: { matchesRemaining: 1 } }),
      player("cezalı", "DF", { role: "LB", suspensionMatches: 1 }),
    ];
    expect(chooseLineup(candidates, "4-4-2")[1]).toMatchObject({
      id: "sol-kanat-bek", role: "LWB", position: "DF", condition: 100,
    });
  });

  it("stoper yerini doldururken koridora yakın beki seçer", () => {
    const left = player("sol", "DF", { role: "LB" });
    const right = player("sağ", "DF", { role: "RB" });
    const slots = FORMATION_SLOTS["4-4-2"];
    expect(bestSlotPlayer([left, right], slots[2]!)).toBe(left);
    expect(bestSlotPlayer([left, right], slots[3]!)).toBe(right);
  });

  it("bot dizilişini kadroya göre seçer ve yerleri ortak kuralla doldurur", () => {
    const formation = "4-1-2-1-2";
    const players = FORMATION_SLOTS[formation].map(({ role }, index) =>
      player(String(index), roleLine(role), { role, shirtNumber: index + 1 }));
    const tactic = selectFormation(players);
    expect(tactic.formation).toBe(formation);
    expect(tactic.slots).toEqual(arrangeSlots(players, formation));
  });

  it("uygun kaleci yoksa kale boş kalır", () => {
    const players = squad().filter(({ position }) => position !== "GK");
    expect(arrangeSlots(players, "4-4-2")[0]).toBeUndefined();
    expect(() => chooseLineup(players, "4-4-2")).toThrow("uygun bir kaleci");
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
