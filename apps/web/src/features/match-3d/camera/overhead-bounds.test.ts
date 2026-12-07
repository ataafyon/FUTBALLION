import { describe, expect, it } from "vitest";
import { PITCH_LENGTH, PITCH_WIDTH } from "../scene/geometry";
import { overheadBounds } from "./camera-path";

const size = (aspect: number) => {
  const { left, right, top, bottom } = overheadBounds(aspect);
  return { width: right - left, height: top - bottom, left, right, top, bottom };
};

describe("kuş bakışı kamera sınırları", () => {
  it("geniş ve dar ekranda sahanın tamamını kenar payıyla gösterir", () => {
    for (const aspect of [0.5, 1, 16 / 9, 3]) {
      const { width, height } = size(aspect);
      expect(width).toBeGreaterThanOrEqual(PITCH_LENGTH + 8 - 1e-9);
      expect(height).toBeGreaterThanOrEqual(PITCH_WIDTH + 8 - 1e-9);
      expect(width / height).toBeCloseTo(aspect);
    }
  });

  it("merkeze göre simetriktir", () => {
    const { left, right, top, bottom } = size(16 / 9);
    expect(left).toBe(-right);
    expect(bottom).toBe(-top);
  });

  it("pencere 0 genişlik veya yükseklikteyken NaN ya da sonsuz vermez", () => {
    for (const aspect of [0, Number.POSITIVE_INFINITY, Number.NaN, -1]) {
      for (const value of Object.values(overheadBounds(aspect))) expect(Number.isFinite(value)).toBe(true);
      const { width, height } = size(aspect);
      expect(width).toBeGreaterThanOrEqual(PITCH_LENGTH + 8 - 1e-9);
      expect(height).toBeGreaterThanOrEqual(PITCH_WIDTH + 8 - 1e-9);
    }
  });
});
