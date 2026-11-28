import { POSITIONS, STARTING_ATTRIBUTES } from "@futballion/shared";
import { expect, it } from "vitest";
import { POSITION_WEIGHTS, ratingFromAttributes } from "./rating";

it.each(POSITIONS)("%s için ağırlıklar, başlangıç puanı ve özellik gelişimi", (position) => {
  const weights = POSITION_WEIGHTS[position];
  expect(weights.reduce((sum, [, weight]) => sum + weight, 0)).toBeCloseTo(1, 12);
  expect(ratingFromAttributes(position, STARTING_ATTRIBUTES)).toBe(50);
  for (const [attribute] of weights) {
    expect(ratingFromAttributes(position, { ...STARTING_ATTRIBUTES, [attribute]: 60 })).toBeGreaterThan(50);
  }
  for (const [value, expected] of [[-10, 1], [50.6, 51], [120, 100]] as const) {
    const attributes = { ...STARTING_ATTRIBUTES };
    for (const [attribute] of weights) attributes[attribute] = value;
    expect(ratingFromAttributes(position, attributes)).toBe(expected);
  }
});
