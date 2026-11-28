
import { describe, expect, it } from "vitest";
import { createFigure, visitFigure, type Joint, type MechPose } from "./model";

describe("Mekanik figür", () => {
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

  it("forma numarasını arkaya ve figüre bakana göre soldan sağa yerleştirir", () => {
    const torso = createFigure("player", 18).children?.[0];
    const segments = torso?.parts.filter(({ finish }) => finish === "metal") ?? [];
    expect(segments).toHaveLength(9);
    expect(segments.every(({ at }) => at[2] < -0.18)).toBe(true);
    expect(segments.slice(0, 2).every(({ at }) => at[0] > 0)).toBe(true);
    expect(segments.slice(2).every(({ at }) => at[0] < 0)).toBe(true);
    expect(createFigure("referee", 18)).toEqual(createFigure("referee"));
    expect(createFigure("player", -1)).toEqual(createFigure("player"));
  });
});
