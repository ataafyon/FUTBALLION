import { describe, expect, it } from "vitest";
import { seasonSeed } from "./season-cron";

describe("sezon tohumu", () => {
  it("aynı dünya ve sezon için hep aynı sayıyı verir", () => {
    expect(seasonSeed("dunya-1", 3)).toBe(seasonSeed("dunya-1", 3));
  });

  it("farklı sezon veya dünya farklı sayı verir", () => {
    const seeds = new Set([
      seasonSeed("dunya-1", 1), seasonSeed("dunya-1", 2), seasonSeed("dunya-1", 3), seasonSeed("dunya-2", 1),
    ]);
    expect(seeds.size).toBe(4);
  });

  it("32 bitlik işaretsiz tam sayı üretir", () => {
    for (let season = 1; season <= 50; season += 1) {
      const seed = seasonSeed("dunya", season);
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(2 ** 32);
    }
  });
});
