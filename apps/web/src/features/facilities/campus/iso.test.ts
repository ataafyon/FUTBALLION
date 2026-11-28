import { describe, expect, it } from "vitest";
import { facilityTier, project } from "./iso";

describe("kampüs çizimi", () => {
  it("seviyeleri görsel kademelere böler", () => {
    expect([1, 3, 4, 6, 7, 9, 10].map(facilityTier)).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });

  it("izometrik izdüşüm: yükseklik yukarı taşır", () => {
    expect(project(0, 0, 0)).toEqual({ x: 0, y: 0 });
    expect(project(0, 0, 1).y).toBeLessThan(0);
    expect(project(1, 0).x).toBeGreaterThan(0);
    expect(project(0, 1).x).toBeLessThan(0);
  });
});
