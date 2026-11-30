import { positionsAt } from "@futballion/match-motion";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { getCameraPose } from "../camera/camera-path";
import { createCrowdRow, PITCH_LENGTH, PITCH_WIDTH, pitchOrigin, toScenePosition } from "./geometry";

describe("3D saha geometrisi", () => {
  it("saha ölçülerini metre olarak korur", () => {
    expect(toScenePosition({ x: 0, y: 0 })).toEqual([-52.5, 0, -34]);
    expect(toScenePosition({ x: PITCH_LENGTH, y: PITCH_WIDTH })).toEqual([52.5, 0, 34]);
  });

  it("örnek senaryodaki oyuncu konumlarını metre olarak korur", () => {
    const homeKeeper = DEMO_SCRIPT.players.find((player) => player.side === "home" && player.role === "GK")!;
    const awayKeeper = DEMO_SCRIPT.players.find((player) => player.side === "away" && player.role === "GK")!;
    expect(toScenePosition(homeKeeper.home)).toEqual([-47.5, 0, 0]);
    expect(toScenePosition(awayKeeper.home, 0.5)).toEqual([47.5, 0.5, 0]);
  });

  it("oyuncu ve topun sahne grubu ile kameranın hedefi aynı merkez dönüşümünü verir", () => {
    const { players, ball } = positionsAt(DEMO_SCRIPT, 0);
    const player = players[DEMO_SCRIPT.players[0]!.id]!;
    for (const point of [player, ball]) {
      const [x, y, z] = pitchOrigin;
      expect(toScenePosition(point)).toEqual([x + point.x, y, z + point.y]);
    }
    expect(getCameraPose("overhead", ball).target).toEqual(toScenePosition(ball));
  });

  it("seyirci noktalarını tekrar üretir ve düşük kalitede seyrekleştirir", () => {
    const row = createCrowdRow(68, 1.45, 2, 0);
    expect(row).toEqual(createCrowdRow(68, 1.45, 2, 0));
    expect(row.length).toBeGreaterThan(createCrowdRow(68, 3.4, 2, 0).length);
    expect(row[1]).toBe(3);
    expect(row[2]).toBe(4.4);
  });
});
