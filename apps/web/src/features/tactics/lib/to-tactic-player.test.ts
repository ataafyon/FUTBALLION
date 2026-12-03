import { describe, expect, it } from "vitest";
import { toTacticPlayer } from "./remote-tactic";

type Row = Parameters<typeof toTacticPlayer>[0];

const row: Row = {
  id: "oyuncu-1", club_id: "kulup-1", first_name: "Ali", last_name: "Kaya", position: "DF",
  age: 24, shirt_number: 4, appearance: { skinTone: 0, hairStyle: 1, hairColor: 2, face: 3 },
  attributes: {} as Row["attributes"], condition: 88, morale: 70, injury: null,
  suspension_matches: 1, yellow_cards: 2, salary: 600, contract_years: 3, created_at: "2026-12-01T00:00:00Z",
};

describe("veritabanı oyuncusu", () => {
  it("sütunları oyuncu alanlarına çevirir", () => {
    expect(toTacticPlayer({ ...row, role: "LB" })).toEqual({
      id: "oyuncu-1", clubId: "kulup-1", firstName: "Ali", lastName: "Kaya", position: "DF", role: "LB",
      age: 24, shirtNumber: 4, appearance: row.appearance, attributes: row.attributes, condition: 88,
      morale: 70, injury: null, suspensionMatches: 1, yellowCards: 2, salary: 600, contractYears: 3,
    });
  });

  it("rol yoksa, bilinmiyorsa veya mevkiye uymuyorsa varsayılan rolü verir", () => {
    expect(toTacticPlayer(row).role).toBe("CB");
    expect(toTacticPlayer({ ...row, role: "XX" }).role).toBe("CB");
    expect(toTacticPlayer({ ...row, role: "ST" }).role).toBe("CB");
    expect(toTacticPlayer({ ...row, position: "FW", role: "LB" }).role).toBe("ST");
  });

  it("kondisyon saatini yalnızca varsa ekler", () => {
    expect(toTacticPlayer(row)).not.toHaveProperty("conditionUpdatedAt");
    expect(toTacticPlayer({ ...row, condition_updated_at: "2026-12-02T10:00:00Z" }).conditionUpdatedAt)
      .toBe("2026-12-02T10:00:00Z");
  });

  it("geçersiz mevkide hata verir", () => {
    expect(() => toTacticPlayer({ ...row, position: "XX" })).toThrow("Oyuncu mevkisi geçersiz.");
  });
});
