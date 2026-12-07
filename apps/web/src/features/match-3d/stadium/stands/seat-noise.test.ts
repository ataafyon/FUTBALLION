import { describe, expect, it } from "vitest";
import { seatNoise } from "./layout";

describe("tribün koltuk gürültüsü", () => {
  it("aynı koltuk için hep aynı değeri verir", () => {
    expect(seatNoise(123)).toBe(seatNoise(123));
  });

  it("değerler 0 ile 1 arasında kalır (1 hariç)", () => {
    for (let index = 0; index < 5000; index++) {
      const value = seatNoise(index);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("komşu koltuklarda bile dengeli dağılır", () => {
    const values = Array.from({ length: 10000 }, (_, index) => seatNoise(index));
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(mean).toBeGreaterThan(0.47);
    expect(mean).toBeLessThan(0.53);
    for (let bucket = 0; bucket < 10; bucket++) {
      const count = values.filter((value) => Math.floor(value * 10) === bucket).length;
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });
});
