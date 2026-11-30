
import { describe, expect, it } from "vitest";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { createFigure, figureAppearance, FIGURE_HEIGHT, visitFigure, type Joint, type MechPose } from "./model";

describe("Oyuncu figürü", () => {
  it.each(["player", "goalkeeper", "referee"] as const)("%s figürünün boyu ve uzuvları doğru", (role) => {
    const heights: number[] = [];
    const kinds = new Set<string>();
    let bottom = Infinity;
    let top = -Infinity;
    visitFigure(createFigure(role), {}, (joint, _, depth) => {
      const height = joint.at[1] + (heights[depth - 1] ?? 0);
      heights[depth] = height;
      for (const part of joint.parts) {
        kinds.add(part.kind);
        bottom = Math.min(bottom, height + part.at[1] - part.size[1] / 2);
        top = Math.max(top, height + part.at[1] + part.size[1] / 2);
      }
    });
    expect(bottom).toBeCloseTo(0);
    expect(top).toBeCloseTo(FIGURE_HEIGHT);
    expect([...kinds]).toEqual(expect.arrayContaining([
      "head", "hair", "neck", "torso", "shorts", "upperArm", "forearm", "hand", "thigh", "calf", "sock", "boot",
    ]));
    const root = createFigure(role);
    const leg = root.children?.find(({ angle }) => angle === "hipR");
    expect(leg!.at[1]).toBe(0);
    expect(root.at[1] / top).toBeCloseTo(0.47);
  });

  it("tüm eklem açılarını gövde ve uzuv hiyerarşisine göre uygular", () => {
    const pose: MechPose = {
      torsoLean: 0.1, head: 0.2, shoulderL: 0.3, elbowL: 0.4, shoulderR: 0.5, elbowR: 0.6,
      hipL: 0.7, kneeL: 0.8, hipR: 0.9, kneeR: 1,
    };
    const seen: [keyof MechPose, number, number][] = [];
    visitFigure(createFigure("player"), pose, ({ angle }, radians, depth) => {
      if (angle) seen.push([angle, radians, depth]);
    });

    expect(seen).toEqual([
      ["torsoLean", 0.1, 1], ["head", 0.2, 2],
      ["shoulderL", 0.3, 2], ["elbowL", 0.4, 3],
      ["shoulderR", 0.5, 2], ["elbowR", 0.6, 3],
      ["hipL", 0.7, 1], ["kneeL", 0.8, 2], ["hipR", 0.9, 1], ["kneeR", 1, 2],
    ]);
  });

  it("eksik ve geçersiz açıları sıfıra çevirir", () => {
    visitFigure(createFigure("player"), { kneeR: Infinity, elbowL: NaN }, (_, radians) => {
      expect(radians).toBe(0);
    });
  });

  it("yalnızca kaleciye iki eldiven takar", () => {
    for (const role of ["player", "goalkeeper", "referee"] as const) {
      const gloves: Joint[] = [];
      visitFigure(createFigure(role), {}, (joint) => {
        if (joint.parts.some(({ finish }) => finish === "glove")) gloves.push(joint);
      });
      expect(gloves.map(({ angle }) => angle)).toEqual(role === "goalkeeper" ? ["elbowL", "elbowR"] : []);
    }
  });

  it("sadece geçerli forma numaralarını taşır", () => {
    expect(createFigure("player", 18).number).toBe(18);
    expect(createFigure("referee", 18).number).toBeUndefined();
    expect(createFigure("player", -1).number).toBeUndefined();
  });

  it("22 oyuncunun kimliğinden çeşitli ve tekrar üretilebilir görünüm çıkarır", () => {
    const ids = DEMO_SCRIPT.players.slice(0, 22).map(({ id }) => id);
    const appearances = ids.map(figureAppearance);
    expect(ids).toHaveLength(22);
    expect(ids.map(figureAppearance)).toEqual(appearances);
    expect(new Set(appearances.map(({ skin }) => skin)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(appearances.map(({ style }) => style)).size).toBeGreaterThanOrEqual(3);
    for (const { heightScale } of appearances) {
      expect(FIGURE_HEIGHT * heightScale).toBeGreaterThanOrEqual(1.75);
      expect(FIGURE_HEIGHT * heightScale).toBeLessThanOrEqual(1.90);
    }
  });
});
