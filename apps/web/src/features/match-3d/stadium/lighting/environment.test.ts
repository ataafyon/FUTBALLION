import { describe, expect, it } from "vitest";
import { lightingFor, weatherFor } from "./environment";
import { createRain } from "./visuals";

describe("Stadyum ortamı", () => {
  it("Başlama saatini Türkiye saatine göre değerlendirir ve demoyu gece açar", () => {
    expect(lightingFor("2026-12-01T07:30:00Z")).toBe("day");
    expect(lightingFor(Date.parse("2026-12-01T16:00:00+03:00"))).toBe("evening");
    expect(lightingFor("2026-12-01T19:00:00+03:00")).toBe("night");
    expect(lightingFor()).toBe("night");
  });

  it("10.000 maçta aynı kimliğe aynı havayı verir ve hedef oranları korur", () => {
    const count = { clear: 0, cloudy: 0, rain: 0, fog: 0 };
    for (let i = 0; i < 10_000; i++) {
      const id = `a0b1c2d3-0000-4000-8000-${i.toString(16).padStart(12, "0")}`;
      const weather = weatherFor(id);
      expect(weatherFor(id)).toBe(weather);
      count[weather]++;
    }
    expect(Math.abs(count.clear / 100 - 60)).toBeLessThanOrEqual(3);
    expect(Math.abs(count.cloudy / 100 - 25)).toBeLessThanOrEqual(3);
    expect(Math.abs(count.rain / 100 - 10)).toBeLessThanOrEqual(3);
    expect(Math.abs(count.fog / 100 - 5)).toBeLessThanOrEqual(3);
  });

  it("Yağmur parçacıklarını aynı tohumdan tekrar üretir", () => {
    expect(createRain(17)).toEqual(createRain(17));
    expect(createRain(17)).not.toEqual(createRain(18));
  });
});
