import { describe, expect, it } from "vitest";
import {
  cardMultiplier, energyAt, energyPerformance, experienceBonus, fatigueMultiplier, growthMultiplier,
  injuryMultiplier, matchEnergyCost, physicalMultiplier, recoveryRate,
} from "./energy";

describe("enerji ve yaş", () => {
  it.each([[100, 1], [70, 0.94], [50, 0.85], [30, 0.7], [0, 0.55]])(
    "%i enerjide performans %f", (energy, power) => expect(energyPerformance(energy)).toBeCloseTo(power),
  );

  it.each([
    [17, 0.88, 0.55, -0.06, 1.04, 1.4, 0.9, 1],
    [25, 1, 0.5 + 0.05 / 9, -0.06 / 9, 1, 1, 1, 1],
    [26, 1, 0.5, 0, 1, 1, 1, 1],
    [27, 1, 0.5 - 0.05 / 8, 0.06 / 8, 1, 1, 1, 1],
    [34, 1.12, 0.45, 0.06, 0.96, 0.5, 1.15, 0.85],
  ])("%i yaş çarpanları", (age, fatigue, recovery, experience, pace, growth, injury, cards) => {
    expect(fatigueMultiplier(age)).toBeCloseTo(fatigue);
    expect(recoveryRate(age)).toBeCloseTo(recovery);
    expect(experienceBonus(age)).toBeCloseTo(experience);
    expect(physicalMultiplier(age)).toBe(pace);
    expect(growthMultiplier(age)).toBe(growth);
    expect(injuryMultiplier(40, age)).toBe(injury);
    expect(injuryMultiplier(20, age)).toBeCloseTo(injury * 2);
    expect(cardMultiplier(age)).toBe(cards);
  });

  it.each([[17, 58, 26.4], [26, 55, 24], [34, 52, 21.6]])(
    "%i yaşta maç ve 48 saatlik dinlenme", (age, end, recovered) => {
      expect(80 - matchEnergyCost(90, age)).toBeCloseTo(end);
      expect(matchEnergyCost(45, age)).toBeCloseTo((80 - end) / 2);
      const at = "2026-12-03T00:00:00Z";
      const player = { age, condition: 50, conditionUpdatedAt: "2026-12-01T00:00:00Z" };
      expect(energyAt(player, at)).toBeCloseTo(50 + recovered);
      expect(energyAt(player, at, 1 / 48)).toBeCloseTo(51 + recovered);
      expect(energyAt({ ...player, condition: 99 }, at)).toBe(100);
      expect(energyAt({ ...player, conditionUpdatedAt: at }, at)).toBe(50);
    },
  );
});
