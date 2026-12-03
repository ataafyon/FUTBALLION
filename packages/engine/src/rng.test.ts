import { describe, expect, it } from "vitest";
import { createRng, resumeRng } from "./rng";

const take = (rng: () => number, count: number) => Array.from({ length: count }, () => rng());

describe("rastgele sayı üreteci", () => {
  it("aynı tohumla aynı diziyi, farklı tohumla farklı diziyi üretir", () => {
    expect(take(createRng(42), 5)).toEqual(take(createRng(42), 5));
    expect(take(createRng(42), 5)).not.toEqual(take(createRng(43), 5));
  });

  it("değerler 0 ile 1 arasında kalır", () => {
    for (const value of take(createRng(7), 1000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("kaydedilen durumdan devam edince dizi kaldığı yerden sürer", () => {
    const full = take(createRng(99), 6);
    const state = { cursor: 99 };
    const first = take(resumeRng(state), 3);
    expect(first).toEqual(full.slice(0, 3));
    expect(take(resumeRng({ cursor: state.cursor }), 3)).toEqual(full.slice(3));
  });

  it("negatif ve büyük tohumları 32 bite indirger", () => {
    expect(take(createRng(-1), 3)).toEqual(take(createRng(0xffffffff), 3));
    expect(take(createRng(2 ** 32 + 5), 3)).toEqual(take(createRng(5), 3));
  });
});
