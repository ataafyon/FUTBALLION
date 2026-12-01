import { expect, it } from "vitest";
import { isCriticalMoment } from "./critical-moment";

it("penaltı, net pozisyon, derbi ve son on dakikayı kritik sayar", () => {
  expect(isCriticalMoment(80, false)).toBe(false);
  expect(isCriticalMoment(81, false)).toBe(true);
  expect(isCriticalMoment(1, true)).toBe(true);
  expect(isCriticalMoment(1, false, "penalty")).toBe(true);
  expect(isCriticalMoment(1, false, "clear_chance")).toBe(true);
  expect(isCriticalMoment(1, false, "corner")).toBe(false);
});
