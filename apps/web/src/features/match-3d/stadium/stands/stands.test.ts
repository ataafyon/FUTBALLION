import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { audioActionAt } from "../../audio/timing";
import { crowdDensities, occupiedSeats, sections, standPoint, standSeats, type CrowdDensity } from "./layout";
import { crowdCues, crowdReactionAt } from "./reaction";

describe("Stadyum tribünleri", () => {
  it("köşeleri birleştirir ve deplasmana bir köşe ayırır", () => {
    for (const { index } of sections) {
      expect(standPoint(index, 1, 13, 8)).toEqual(standPoint((index + 1) % sections.length, 0, 13, 8));
    }
    expect(sections.filter(({ side }) => side === "away").map(({ index }) => index)).toEqual([5]);
  });

  it.each([false, true])("doluluk belirlenimlidir (düşük kalite: %s)", (lowQuality) => {
    const seats = standSeats(lowQuality);
    const generatedAgain = standSeats(lowQuality);
    let previous: typeof seats = [];
    for (const [density, ratio] of Object.entries(crowdDensities)) {
      const filled = occupiedSeats(seats, density as CrowdDensity);
      expect(filled).toHaveLength(Math.round(seats.length * ratio));
      expect(filled).toEqual(occupiedSeats(generatedAgain, density as CrowdDensity));
      expect(filled.slice(0, previous.length)).toEqual(previous);
      previous = filled;
    }
  });

  it("gol sesiyle başlayıp üç saniye boyunca sadece golü atan tribünü kaldırır", () => {
    const goal = DEMO_SCRIPT.actions.find(({ kind }) => kind === "goal")!;
    const cues = crowdCues(DEMO_SCRIPT);
    expect(audioActionAt(DEMO_SCRIPT, goal.t)).toBe(goal);
    for (const scorer of ["home", "away"] as const) {
      const other = scorer === "home" ? "away" : "home";
      const mirrored = cues.map((cue) => cue.start === goal.t ? { ...cue, side: scorer } : cue);
      expect(crowdReactionAt(mirrored, goal.t - 1, scorer)).toBeLessThanOrEqual(0.15);
      for (let age = 0; age <= 3_000; age += 125) {
        expect(crowdReactionAt(mirrored, goal.t + age, scorer)).toBeGreaterThan(0.2);
        expect(crowdReactionAt(mirrored, goal.t + age, other)).toBeLessThanOrEqual(0.05);
      }
      expect(crowdReactionAt(mirrored, goal.t + 3_001, scorer)).toBeLessThanOrEqual(0.15);
    }
  });

  it("kaçan pozisyonda kısa bir dalga üretir", () => {
    const miss = DEMO_SCRIPT.actions.find(({ kind }) => kind === "miss")!;
    const cues = crowdCues(DEMO_SCRIPT);
    expect(crowdReactionAt(cues, miss.t + 550, "home")).toBeCloseTo(0.15);
    expect(crowdReactionAt(cues, miss.t + 550, "away")).toBeCloseTo(0.15);
    expect(crowdReactionAt(cues, miss.t + 1100, "home")).toBe(0);
  });
});
