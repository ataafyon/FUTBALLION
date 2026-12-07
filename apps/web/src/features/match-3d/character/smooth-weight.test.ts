import { describe, expect, it } from "vitest";
import { smoothWeight } from "./animation-keyframes";

describe("animasyon yumuşatma", () => {
  it("0 ile 1 arasında kalır; dışındaki değerleri sınıra çeker", () => {
    expect(smoothWeight(-2)).toBe(0);
    expect(smoothWeight(0)).toBe(0);
    expect(smoothWeight(1)).toBe(1);
    expect(smoothWeight(5)).toBe(1);
  });

  it("ortada yarıya ulaşır ve iki yana simetriktir", () => {
    expect(smoothWeight(0.5)).toBe(0.5);
    expect(smoothWeight(0.25) + smoothWeight(0.75)).toBeCloseTo(1);
  });

  it("hep artar, başta ve sonda yavaştır", () => {
    let previous = -1;
    for (let step = 0; step <= 20; step++) {
      const value = smoothWeight(step / 20);
      expect(value).toBeGreaterThan(previous);
      previous = value;
    }
    expect(smoothWeight(0.1)).toBeLessThan(0.1);
    expect(smoothWeight(0.9)).toBeGreaterThan(0.9);
  });

  it("geçersiz değerde 0 verir", () => {
    expect(smoothWeight(Number.NaN)).toBe(0);
  });
});
