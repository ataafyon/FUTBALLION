import { expect, it } from "vitest";
import { shownAttribute } from "./display";

it("antrenmanla küsuratlı olan özelliği tam sayı gösterir", () => {
  expect(shownAttribute(50.09023409506306)).toBe(50);
  expect(shownAttribute(52.5)).toBe(53);
  expect(shownAttribute(49.6)).toBe(50);
  expect(shownAttribute(100)).toBe(100);
});
