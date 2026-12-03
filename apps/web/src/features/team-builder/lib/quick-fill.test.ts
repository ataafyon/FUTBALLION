import { createRng } from "@futballion/engine";
import { describe, expect, it } from "vitest";
import { APPEARANCE_OPTIONS, randomAppearance } from "./quick-fill";

describe("randomAppearance", () => {
  it("her görünüm değeri seçenek sayısının içinde kalır", () => {
    const rng = createRng(3);
    for (let i = 0; i < 500; i++) {
      const appearance = randomAppearance(rng);
      for (const key of Object.keys(APPEARANCE_OPTIONS) as (keyof typeof APPEARANCE_OPTIONS)[]) {
        expect(Number.isInteger(appearance[key])).toBe(true);
        expect(appearance[key]).toBeGreaterThanOrEqual(0);
        expect(appearance[key]).toBeLessThan(APPEARANCE_OPTIONS[key]);
      }
    }
  });

  it("uç rastgele değerlerde de sınırda kalır", () => {
    expect(randomAppearance(() => 0)).toEqual({ skinTone: 0, hairStyle: 0, hairColor: 0, face: 0 });
    expect(randomAppearance(() => 0.999999)).toEqual({
      skinTone: APPEARANCE_OPTIONS.skinTone - 1,
      hairStyle: APPEARANCE_OPTIONS.hairStyle - 1,
      hairColor: APPEARANCE_OPTIONS.hairColor - 1,
      face: APPEARANCE_OPTIONS.face - 1,
    });
  });
});
