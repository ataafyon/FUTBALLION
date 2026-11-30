import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { applyTraining, defaultSessionStart, overlapsMatch, SEGMENTED_BROADCAST_MINUTES, type TrainingOptions } from "./index";

const minute = 60_000;
const day = 1440 * minute;

describe("Saatli antrenman", () => {
  it("ısınmayı, yayın süresini ve birbirine değen sınırları hesaba katar", () => {
    const kickoff = 600 * minute;
    expect(overlapsMatch(kickoff - 90 * minute, 60, kickoff)).toBe(false);
    expect(overlapsMatch(kickoff - 89 * minute, 60, kickoff)).toBe(true);
    expect(overlapsMatch(kickoff + 14 * minute, 60, kickoff)).toBe(true);
    expect(overlapsMatch(kickoff + 15 * minute, 60, kickoff)).toBe(false);
    expect(overlapsMatch(kickoff + 15 * minute, 60, kickoff, SEGMENTED_BROADCAST_MINUTES)).toBe(true);
  });

  it("bir sezon boyunca varsayılan seansları maç aralığının dışında bırakır", () => {
    const kickoffs = Array.from({ length: 30 }, (_, index) =>
      2 * index * day + (index % 3 === 0 ? 330 : index % 3 === 1 ? 900 : 1350) * minute);
    for (let index = 0; index < 60; index++) {
      const start = defaultSessionStart(index * day, kickoffs, SEGMENTED_BROADCAST_MINUTES);
      expect(start).toBeDefined();
      expect(kickoffs.every((kickoff) => !overlapsMatch(start!, 90, kickoff, SEGMENTED_BROADCAST_MINUTES))).toBe(true);
    }
  });

  it("sezonluk gelişimi %5 içinde tutar ve ikinci seansın bedelini artırır", () => {
    const initial = { attributes: STARTING_ATTRIBUTES, age: 19, condition: 100 };
    const options: TrainingOptions = { intensity: "medium", focus: "attack", trainingGroundLevel: 1, minutesPlayed: 0, seed: 1 };
    const progression = (count: number, session?: TrainingOptions["session"]) => {
      let player = initial;
      for (let seed = 1; seed <= count; seed++) {
        player = { ...initial, attributes: applyTraining(player, { ...options, seed, session }).attributes };
      }
      const gains = Object.values(player.attributes).map((value) => value - 50);
      return gains.reduce((sum, gain) => sum + gain, 0) / gains.length;
    };
    const previous = progression(30);
    expect(Math.abs(progression(60, { duration: 90, second: false }) / previous - 1)).toBeLessThanOrEqual(0.05);
    const first = applyTraining(initial, { ...options, session: { duration: 90, second: false } });
    const second = applyTraining(initial, { ...options, session: { duration: 90, second: true } });
    expect(second.attributes.finishing).toBeGreaterThan(50);
    expect(second.attributes.finishing).toBeLessThan(first.attributes.finishing);
    expect(second.condition).toBeLessThan(first.condition);
    expect(second.injuryRisk).toBeGreaterThan(first.injuryRisk);
  });
});
