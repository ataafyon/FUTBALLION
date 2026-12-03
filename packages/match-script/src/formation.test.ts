import { describe, expect, it } from "vitest";
import {
  approachMs, formationPosition, inPenaltyArea, metresBetween, PITCH_CENTER, PLAYER_ACCELERATION, PLAYER_MAX_SPEED, withinPitch,
} from "./formation";
import type { PitchPoint, ScriptPlayer, Side } from "./types";

const mirror = ({ x, y }: PitchPoint): PitchPoint => ({ x: 105 - x, y });

function player(side: Side, role: ScriptPlayer["role"], home: PitchPoint): ScriptPlayer {
  return { id: `${side}-${role}`, side, number: 1, name: "Yelova", role, home };
}

describe("saha yardımcıları", () => {
  it("noktayı 105×68 sahanın içine sınırlar", () => {
    expect(withinPitch({ x: -3, y: 70 })).toEqual({ x: 0, y: 68 });
    expect(withinPitch({ x: 110, y: -1 })).toEqual({ x: 105, y: 0 });
    expect(withinPitch({ x: 40, y: 20 })).toEqual({ x: 40, y: 20 });
  });

  it("iki nokta arasını metre olarak ölçer", () => {
    expect(metresBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(metresBetween(PITCH_CENTER, PITCH_CENTER)).toBe(0);
  });

  it("noktayı tarafın kendi ceza sahasına çeker", () => {
    expect(inPenaltyArea({ x: 60, y: 34 }, "home")).toEqual({ x: 16.5, y: 34 });
    expect(inPenaltyArea({ x: 40, y: 34 }, "away")).toEqual({ x: 88.5, y: 34 });
    expect(inPenaltyArea({ x: 5, y: 0 }, "home").y).toBeCloseTo(34 - 20.16);
    expect(inPenaltyArea({ x: 5, y: 68 }, "away").y).toBeCloseTo(34 + 20.16);
    // İç pay ceza sahası çizgilerinden içeride tutar.
    const inside = inPenaltyArea({ x: 0, y: 0 }, "home", 1);
    expect(inside.x).toBe(1);
    expect(inside.y).toBeCloseTo(34 - 20.16 + 1);
  });
});

describe("koşu süresi", () => {
  const rampDistance = PLAYER_MAX_SPEED ** 2 / PLAYER_ACCELERATION;

  it("duran oyuncu için 0, mesafe arttıkça artar", () => {
    expect(approachMs(0)).toBe(0);
    let last = 0;
    for (const distance of [1, 5, 10, rampDistance, 20, 40, 80]) {
      const ms = approachMs(distance);
      expect(ms).toBeGreaterThan(last);
      last = ms;
    }
  });

  it("hızlanma ile en yüksek hız arasında kesintisiz geçer", () => {
    expect(approachMs(rampDistance - 1e-9)).toBeCloseTo(approachMs(rampDistance + 1e-9), 3);
  });

  it("uzun koşuda en yüksek hızı aşmaz", () => {
    const extra = 50;
    expect(approachMs(rampDistance + extra) - approachMs(rampDistance)).toBeCloseTo(1000 * extra / PLAYER_MAX_SPEED);
  });
});

describe("diziliş yeri", () => {
  it("kaleci kalesinin önünde, topun hizasına göre kalır", () => {
    for (const ball of [PITCH_CENTER, { x: 10, y: 20 }, { x: 95, y: 60 }]) {
      const spot = formationPosition(player("home", "GK", { x: 2, y: 34 }), { x: 2, y: 34 }, ball);
      expect(spot.x).toBeGreaterThanOrEqual(2);
      expect(spot.x).toBeLessThanOrEqual(9);
    }
  });

  it("deplasman takımı ev sahibinin aynasıdır", () => {
    const balls = [PITCH_CENTER, { x: 20, y: 10 }, { x: 80, y: 55 }];
    const cases: [ScriptPlayer["role"], PitchPoint][] = [["GK", { x: 2, y: 34 }], ["DF", { x: 20, y: 15 }], ["MF", { x: 40, y: 50 }], ["FW", { x: 60, y: 34 }]];
    for (const [role, home] of cases) {
      for (const ball of balls) {
        for (const possession of ["home", "away", null] as const) {
          const homeSpot = formationPosition(player("home", role, home), home, ball, possession);
          const swapped = possession === null ? null : possession === "home" ? "away" : "home";
          const awaySpot = formationPosition(player("away", role, mirror(home)), mirror(home), mirror(ball), swapped);
          expect(awaySpot.x).toBeCloseTo(mirror(homeSpot).x);
          expect(awaySpot.y).toBeCloseTo(homeSpot.y);
        }
      }
    }
  });

  it("aynı girdiyle hep aynı yeri verir", () => {
    const df = player("home", "DF", { x: 20, y: 15 });
    expect(formationPosition(df, df.home, { x: 70, y: 30 }, "away")).toEqual(formationPosition(df, df.home, { x: 70, y: 30 }, "away"));
  });
});
