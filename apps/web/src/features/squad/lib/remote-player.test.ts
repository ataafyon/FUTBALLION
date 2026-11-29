import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { toSquadPlayer } from "./remote-player";

const row = {
  id: "oyuncu-1",
  club_id: "kulup-1",
  first_name: "Aras",
  last_name: "Yelkıran",
  position: "DF",
  age: 24,
  shirt_number: 5,
  appearance: { skinTone: 1, hairStyle: 2, hairColor: 3, face: 4 },
  attributes: { ...STARTING_ATTRIBUTES, tackling: 68 },
  condition: 63,
  morale: 82,
  injury: { matchesRemaining: 2 },
  suspension_matches: 1,
  yellow_cards: 4,
  salary: 650,
  contract_years: 3,
  created_at: "2026-11-28T00:00:00Z",
};

describe("veritabanı oyuncusunu kadroya aktarma", () => {
  it("oyuncu bilgilerini ve maç durumunu ekrana aktarır", () => {
    expect(toSquadPlayer(row)).toEqual({
      id: "oyuncu-1",
      clubId: "kulup-1",
      firstName: "Aras",
      lastName: "Yelkıran",
      position: "DF",
      role: "CB",
      age: 24,
      shirtNumber: 5,
      appearance: row.appearance,
      attributes: row.attributes,
      condition: 63,
      morale: 82,
      injury: { matchesRemaining: 2 },
      suspensionMatches: 1,
      yellowCards: 4,
      salary: 650,
      contractYears: 3,
    });
  });

  it("sıfır değerleri ve sakatlığın olmayışını korur", () => {
    expect(toSquadPlayer({ ...row, condition: 0, morale: 0, injury: null, suspension_matches: 0 }))
      .toMatchObject({ condition: 0, morale: 0, injury: null, suspensionMatches: 0 });
  });

  it("kayıtlı detaylı rolü korur", () => {
    expect(toSquadPlayer({ ...row, role: "LB" })).toMatchObject({ position: "DF", role: "LB" });
  });

  it("geçersiz veya hattıyla uyuşmayan rolü reddeder", () => {
    for (const role of ["X", "ST"]) {
      expect(() => toSquadPlayer({ ...row, role })).toThrow("Oyuncunun rolü geçersiz.");
    }
  });

  it("geçersiz mevkileri reddeder", () => {
    expect(() => toSquadPlayer({ ...row, position: "X" })).toThrow("Oyuncunun mevkisi geçersiz.");
  });
});
