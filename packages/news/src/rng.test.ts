import { describe, expect, it } from "vitest";
import { createRng } from "./rng";

function take(seed: number, count: number): number[] {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => rng());
}

describe("createRng", () => {
  it("aynı tohumla aynı diziyi üretir", () => {
    expect(take(42, 20)).toEqual(take(42, 20));
  });

  it("farklı tohumlar farklı dizi üretir", () => {
    expect(take(1, 5)).not.toEqual(take(2, 5));
  });

  it("değerler 0 ile 1 arasında kalır (1 hariç)", () => {
    for (const value of take(7, 2000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("tohumu 32 bitlik tam sayıya indirger", () => {
    expect(take(2 ** 32 + 5, 5)).toEqual(take(5, 5));
    expect(take(-1, 5)).toEqual(take(2 ** 32 - 1, 5));
  });

  it("değerler aralığa dengeli dağılır", () => {
    const values = take(123, 10000);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
    expect(values.filter((value) => value < 0.5).length).toBeGreaterThan(4800);
  });
});
