import { describe, expect, it } from "vitest";
import { generateYouthProfile } from "./youth";

describe("Akademi oyuncusu", () => {
  it("aynı yetiştirme için hep aynı ad ve görünümü üretir", () => {
    const id = "0b6f7a3e-5c1d-4f6a-9d2e-1a2b3c4d5e6f";
    expect(generateYouthProfile(id)).toEqual(generateYouthProfile(id));
  });

  it("geçerli ad ve görünüm aralıkları üretir", () => {
    for (let index = 0; index < 50; index++) {
      const { first_name, last_name, appearance } = generateYouthProfile(`yetistirme-${index}`);
      expect(first_name.length).toBeGreaterThanOrEqual(2);
      expect(last_name.length).toBeGreaterThanOrEqual(2);
      expect(appearance.skinTone).toBeLessThan(6);
      expect(appearance.hairStyle).toBeLessThan(8);
      expect(appearance.hairColor).toBeLessThan(6);
      expect(appearance.face).toBeLessThan(6);
    }
  });
});
