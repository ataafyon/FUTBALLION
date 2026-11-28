import { expect, it } from "vitest";
import { radarPoints } from "./radar";

it("değerleri tepeden başlayarak saat yönünde puanlarına göre ölçekler", () => {
  const expected = [
    { x: 100, y: 20 },
    { x: 140, y: 100 },
    { x: 100, y: 120 },
    { x: 40, y: 100 },
  ];
  radarPoints([100, 50, 25, 75], 100, 80).forEach(({ x, y }, index) => {
    expect(x).toBeCloseTo(expected[index].x);
    expect(y).toBeCloseTo(expected[index].y);
  });
});

it("17 ekseni eşit açılarla yerleştirir ve 1 puanı merkezden ayırır", () => {
  const points = radarPoints(Array.from({ length: 17 }, () => 1), 0, 100);
  expect(points).toHaveLength(17);
  points.forEach(({ x, y }, index) => {
    const next = points[(index + 1) % points.length];
    expect(Math.hypot(x, y)).toBeCloseTo(1);
    expect(x * next.x + y * next.y).toBeCloseTo(Math.cos((2 * Math.PI) / 17));
  });
});
