import { describe, expect, it } from "vitest";
import { createCrowdRow, createGoalNet, GOAL_DEPTH, GOAL_HEIGHT, PITCH_LENGTH, PITCH_WIDTH, toScenePosition } from "./geometry";

describe("3D saha geometrisi", () => {
  it("saha ölçülerini metre olarak korur", () => {
    expect(toScenePosition({ x: 0, y: 0 })).toEqual([0, 0, 0]);
    expect(toScenePosition({ x: PITCH_LENGTH, y: PITCH_WIDTH })).toEqual([105, 0, 68]);
  });

  it("örnek senaryodaki oyuncu konumlarını metre olarak korur", async () => {
    const { DEMO_SCRIPT } = await import("@futballion/match-script");
    const homeKeeper = DEMO_SCRIPT.players.find((player) => player.side === "home" && player.role === "GK")!;
    const awayKeeper = DEMO_SCRIPT.players.find((player) => player.side === "away" && player.role === "GK")!;
    expect(toScenePosition(homeKeeper.home)).toEqual([5, 0, 34]);
    expect(toScenePosition(awayKeeper.home, 0.5)).toEqual([100, 0.5, 34]);
  });

  it("iki kalitede de kale ağını zeminden üst direğe kadar oluşturur", () => {
    const low = createGoalNet(12, 4);
    const high = createGoalNet(24, 8);
    expect(high.length).toBeGreaterThan(low.length);
    for (const net of [low, high]) {
      expect(net.length % 6).toBe(0);
      const xs = net.filter((_, index) => index % 3 === 0);
      const ys = net.filter((_, index) => index % 3 === 1);
      const zs = net.filter((_, index) => index % 3 === 2);
      expect(Math.min(...xs)).toBe(0);
      expect(Math.max(...xs)).toBe(GOAL_DEPTH);
      expect(Math.min(...ys)).toBe(0);
      expect(Math.max(...ys)).toBeCloseTo(GOAL_HEIGHT);
      expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(7.32);
    }
  });

  it("seyirci noktalarını tekrar üretir ve düşük kalitede seyrekleştirir", () => {
    const row = createCrowdRow(68, 1.45, 2, 0);
    expect(row).toEqual(createCrowdRow(68, 1.45, 2, 0));
    expect(row.length).toBeGreaterThan(createCrowdRow(68, 3.4, 2, 0).length);
    expect(row[1]).toBe(3);
    expect(row[2]).toBe(4.4);
  });
});
