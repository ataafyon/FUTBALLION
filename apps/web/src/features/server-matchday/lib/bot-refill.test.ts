import { SQUAD_MIN_IN_SEASON, STARTING_ATTRIBUTES } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { planBotRefill, type SquadMember } from "./bot-refill";

const squad = (positions: SquadMember["position"][]) => positions.map((position, index) => ({ position, shirt_number: index + 1 }));

describe("bot kadrosu tamamlama", () => {
  it("18'in altındaki kadroyu eksik mevkilerden başlayarak 17 yaşında, eşit özellikli gençlerle tamamlar", () => {
    const rows = planBotRefill("kulup", 2, squad(["GK", "DF", "DF", "MF", "MF", "MF", "FW", "FW", "DF", "MF", "FW", "DF", "MF", "FW"]));
    expect(rows).toHaveLength(SQUAD_MIN_IN_SEASON - 14);
    expect(rows[0]!.position).toBe("GK");
    expect(rows.every((row) => row.age === 17 && row.club_id === "kulup")).toBe(true);
    expect(rows.every((row) => JSON.stringify(row.attributes) === JSON.stringify(STARTING_ATTRIBUTES))).toBe(true);
    expect(rows.map((row) => row.shirt_number)).toEqual([15, 16, 17, 18]);
  });

  it("18 ve üzerindeki kadroya oyuncu eklemez; aynı girdiyle aynı oyuncuları üretir", () => {
    expect(planBotRefill("kulup", 2, squad(Array(18).fill("MF")))).toEqual([]);
    const short = squad(["GK", "DF"]);
    expect(planBotRefill("kulup", 3, short)).toEqual(planBotRefill("kulup", 3, short));
    expect(planBotRefill("kulup", 3, short)).toHaveLength(16);
  });
});
