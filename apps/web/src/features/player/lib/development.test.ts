import { expect, it } from "vitest";
import { developmentExpectation } from "./development";

it.each([
  [17, "Hızlı"],
  [21, "Hızlı"],
  [22, "Orta"],
  [29, "Orta"],
  [30, "Yavaş"],
  [34, "Yavaş"],
])("%i yaşındaki oyuncunun gelişim beklentisi %s", (age, expected) => {
  expect(developmentExpectation(age)).toBe(expected);
});
