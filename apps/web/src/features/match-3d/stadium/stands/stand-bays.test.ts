import { describe, expect, it } from "vitest";
import { TUNNEL_WIDTH } from "../perimeter/layout";
import { sections, standBays } from "./layout";

describe("tribün bölümleri", () => {
  it("tünelsiz her tribünü boşluksuz, en fazla 13 metrelik bölümlere ayırır", () => {
    for (const section of sections) {
      const bays = standBays(section, false);
      expect(bays[0][0]).toBe(0);
      expect(bays.at(-1)?.[1]).toBeCloseTo(1);
      for (let i = 1; i < bays.length; i++) expect(bays[i][0]).toBeCloseTo(bays[i - 1][1]);
      for (const [start, end] of bays) {
        expect(end).toBeGreaterThan(start);
        expect((end - start) * section.length).toBeLessThanOrEqual(13 + 1e-9);
      }
    }
  });

  it("tünel varsa ilk tribünün ortasında tünel için boşluk bırakır", () => {
    const bays = standBays(sections[0], true);
    const gapStart = Math.max(...bays.filter(([, end]) => end <= 0.5).map(([, end]) => end));
    const gapEnd = Math.min(...bays.filter(([start]) => start >= 0.5).map(([start]) => start));
    expect(bays.some(([start, end]) => start < 0.5 && end > 0.5)).toBe(false);
    expect((gapEnd - gapStart) * sections[0].length).toBeGreaterThan(TUNNEL_WIDTH);
    expect(gapStart + gapEnd).toBeCloseTo(1);
  });

  it("tünel yalnızca ilk tribünü etkiler", () => {
    for (const section of sections.slice(1)) expect(standBays(section, true)).toEqual(standBays(section, false));
  });
});
