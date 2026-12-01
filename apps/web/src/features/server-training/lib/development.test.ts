import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { calculateTrainingUpdates, DEFAULT_TRAINING_PLAN } from "./development";

const young = { id: "young", age: 19, condition: 100, attributes: STARTING_ATTRIBUTES };
const adult = { ...young, id: "adult", age: 26 };
const veteran = { ...young, id: "veteran", age: 32 };

describe("Maç günü oyuncu gelişimi", () => {
  it("enerjiyi seans bitişine kadar toparlayıp kesirli tüketimi uygular", () => {
    const conditionUpdatedAt = "2026-12-01T10:00:00Z";
    const player = { ...adult, condition: 50, conditionUpdatedAt };
    const [result] = calculateTrainingUpdates([player], DEFAULT_TRAINING_PLAN, 1, "seans",
      { duration: 60, second: false }, { at: "2026-12-01T13:00:00Z", hourlyBonus: 0 });
    expect(result.condition).toBeCloseTo(46.5);
    expect(result.previous_condition).toBe(50);
    expect(result.previous_condition_updated_at).toBe(conditionUpdatedAt);
  });
  it("genç oyuncuyu daha hızlı geliştirir ve kıdemli oyuncuyu daha yavaş geliştirir", () => {
    const [youngUpdate, adultUpdate, veteranUpdate] = calculateTrainingUpdates(
      [young, adult, veteran], DEFAULT_TRAINING_PLAN, 1, "fixture",
    );
    expect(youngUpdate.attributes.finishing).toBeGreaterThan(adultUpdate.attributes.finishing);
    expect(adultUpdate.attributes.finishing).toBeGreaterThan(50);
    expect(veteranUpdate.attributes.finishing).toBeGreaterThan(50);
    expect(veteranUpdate.attributes.finishing).toBeLessThan(adultUpdate.attributes.finishing);
  });

  it("tesis seviyesini, antrenman odağını ve yoğunluğunu hesaba katar", () => {
    const calculate = (level: number, intensity: "low" | "high") =>
      calculateTrainingUpdates([young], { focus: "defense", intensity }, level, "fixture")[0].attributes;

    expect(calculate(10, "high").tackling).toBeGreaterThan(calculate(1, "high").tackling);
    expect(calculate(10, "high").tackling).toBeGreaterThan(calculate(10, "low").tackling);
    expect(calculate(10, "high").tackling).toBeGreaterThan(calculate(10, "high").finishing);
  });

  it("aynı fikstür için kadro sırasından bağımsız sonuç verir ve girdiyi değiştirmez", () => {
    const original = { ...young, attributes: { ...young.attributes, finishing: 100 } };
    const updates = calculateTrainingUpdates([original, adult], DEFAULT_TRAINING_PLAN, 1, "fixture");
    const reordered = calculateTrainingUpdates([adult, original], DEFAULT_TRAINING_PLAN, 1, "fixture");

    expect(updates).toEqual(reordered.reverse());
    expect(updates[0].previous_attributes).toEqual(original.attributes);
    expect(updates[0].attributes.finishing).toBe(100);
    expect(original.attributes.tackling).toBe(50);
  });
});
