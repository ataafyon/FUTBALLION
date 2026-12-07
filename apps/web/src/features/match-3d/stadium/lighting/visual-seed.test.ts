import { describe, expect, it } from "vitest";
import { matchVisualSeed } from "./environment";

describe("maç görseli tohumu", () => {
  it("aynı maç kimliği için hep aynı sayıyı verir", () => {
    expect(matchVisualSeed("mac-42")).toBe(matchVisualSeed("mac-42"));
  });

  it("farklı maçlar farklı sayı alır", () => {
    const seeds = new Set(Array.from({ length: 200 }, (_, index) => matchVisualSeed(`mac-${index}`)));
    expect(seeds.size).toBe(200);
  });

  it("32 bitlik işaretsiz tam sayı üretir, boş kimlikte de", () => {
    for (const id of ["", "a", "mac-1", "çok-uzun-bir-maç-kimliği-ğüşiöç"]) {
      const seed = matchVisualSeed(id);
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(2 ** 32);
    }
  });
});
