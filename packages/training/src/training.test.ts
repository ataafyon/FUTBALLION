import { describe, expect, it } from "vitest";
import { STARTING_ATTRIBUTES } from "../../shared/src/player";
import { applyTraining, type TrainingOptions } from "./index";

const player = { age: 19, attributes: STARTING_ATTRIBUTES, condition: 100 };
const options: TrainingOptions = {
  intensity: "medium",
  focus: "attack",
  trainingGroundLevel: 1,
  minutesPlayed: 90,
  seed: 42,
};

describe("applyTraining", () => {
  it.each([
    [17, 6, 10],
    [21, 6, 10],
    [22, 3, 5],
    [29, 3, 5],
    [30, -3, -1],
    [31, -3, -1],
    [34, -3, -1],
    [35, -3, -1],
  ])("%i yaşında 30 oturumda %i ile %i puan değişim sağlar", (age, min, max) => {
    let attributes = player.attributes;
    for (let seed = 0; seed < 30; seed++) {
      // Oyuncu oturumlar arasında dinlenir.
      ({ attributes } = applyTraining({ ...player, age, attributes }, { ...options, seed }));
    }
    for (const value of Object.values(attributes)) {
      expect(value - 50).toBeGreaterThanOrEqual(min);
      expect(value - 50).toBeLessThanOrEqual(max);
    }
  });

  it("yoğunluk arttıkça gelişimi ve sakatlık riskini artırır, kondisyonu düşürür", () => {
    const low = applyTraining(player, { ...options, intensity: "low" });
    const medium = applyTraining(player, options);
    const high = applyTraining(player, { ...options, intensity: "high" });
    for (const [lighter, harder] of [[low, medium], [medium, high]] as const) {
      expect(harder.attributes.finishing).toBeGreaterThan(lighter.attributes.finishing);
      expect(harder.condition).toBeLessThan(lighter.condition);
      expect(harder.injuryRisk).toBeGreaterThan(lighter.injuryRisk);
    }
  });

  it("antrenman sahası seviye 10'da tesis ekranında yazan 1,45 kat gelişimi verir", () => {
    const growth = (level: number) =>
      applyTraining(player, { ...options, trainingGroundLevel: level }).attributes.passing
        - player.attributes.passing;
    // @futballion/facilities trainingMultiplier(10) = 1 + 9 × 0,05
    expect(growth(10) / growth(1)).toBeCloseTo(1.45, 10);
    expect(growth(5) / growth(1)).toBeCloseTo(1.2, 10);
  });

  it("odak, tesis seviyesi ve maç süresi gelişimi artırır", () => {
    const baseline = applyTraining(player, options);
    const physical = applyTraining(player, { ...options, focus: "physical" });
    const upgraded = applyTraining(player, { ...options, trainingGroundLevel: 10 });
    const noMatch = applyTraining(player, { ...options, minutesPlayed: 0 });
    expect(physical.attributes.pace).toBeGreaterThan(baseline.attributes.pace);
    expect(baseline.attributes.finishing).toBeGreaterThan(physical.attributes.finishing);
    expect(upgraded.attributes.finishing).toBeGreaterThan(baseline.attributes.finishing);
    expect(baseline.attributes.finishing).toBeGreaterThan(noMatch.attributes.finishing);
  });

  it("aynı girdiyle aynı sonucu üretir ve oyuncuyu değiştirmez", () => {
    const input = Object.freeze({ ...player, attributes: Object.freeze({ ...player.attributes }) });
    const result = applyTraining(input, options);
    expect(result).toEqual(applyTraining(input, options));
    expect(result.attributes.finishing).not.toBe(
      applyTraining(input, { ...options, seed: 43 }).attributes.finishing,
    );
    expect(input).toEqual(player);
  });

  it("özellikleri ve kondisyonu sınırlar, yorgunlukla risk artar", () => {
    const rested = applyTraining(player, options);
    const tired = applyTraining({ ...player, condition: 2 }, options);
    const upper = applyTraining({
      ...player, attributes: { ...player.attributes, finishing: 99.99 },
    }, options);
    const lower = applyTraining({
      ...player, age: 31, attributes: { ...player.attributes, finishing: 1.01 },
    }, options);
    expect(upper.attributes.finishing).toBe(100);
    expect(lower.attributes.finishing).toBe(1);
    expect(tired.condition).toBe(0);
    expect(tired.injuryRisk).toBeGreaterThan(rested.injuryRisk);
    expect(tired.injuryRisk).toBeLessThanOrEqual(1);
  });
});
