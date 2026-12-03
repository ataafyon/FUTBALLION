import { describe, expect, it } from "vitest";
import { defaultRoleForPosition, ROLE_HOME_ZONE, STARTING_ATTRIBUTES, type Player, type Position, type Role } from "@futballion/shared";
import { slotScore } from "./lineup";

function player(position: Position, overrides: Partial<Player> = {}): Player {
  return {
    id: "oyuncu", position, role: defaultRoleForPosition(position), clubId: "kulup", firstName: "Ayın", lastName: "Yelova",
    age: 24, shirtNumber: 1, appearance: { skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 },
    attributes: { ...STARTING_ATTRIBUTES }, condition: 100, morale: 70,
    injury: null, suspensionMatches: 0, yellowCards: 0, salary: 0, contractYears: 1,
    ...overrides,
  };
}

const slot = (role: Role) => ({ role, zone: ROLE_HOME_ZONE[role] });

describe("slotScore", () => {
  it("kondisyonla doğru orantılıdır, sıfır kondisyonda sıfırdır", () => {
    const fresh = slotScore(player("FW", { role: "ST" }), slot("ST"));
    expect(fresh).toBeGreaterThan(0);
    expect(slotScore(player("FW", { role: "ST", condition: 50 }), slot("ST"))).toBeCloseTo(fresh / 2);
    expect(slotScore(player("FW", { role: "ST", condition: 0 }), slot("ST"))).toBe(0);
  });

  it("oyuncuyu kendi rolünde, uzak bir mevkiden yüksek puanlar", () => {
    const striker = player("FW", { role: "ST" });
    expect(slotScore(striker, slot("ST"))).toBeGreaterThan(slotScore(striker, slot("CB")));
  });
});
