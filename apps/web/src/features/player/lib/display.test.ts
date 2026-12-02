import { expect, it } from "vitest";
import { shownAttribute, signedPercent } from "./display";

it("antrenmanla küsuratlı olan özelliği tam sayı gösterir", () => {
  expect(shownAttribute(50.09023409506306)).toBe(50);
  expect(shownAttribute(52.5)).toBe(53);
  expect(shownAttribute(49.6)).toBe(50);
  expect(shownAttribute(100)).toBe(100);
});

it("yüzdeyi Türkçe ön ek biçiminde yazar", () => {
  expect(signedPercent(5)).toBe("+%5");
  expect(signedPercent(-8)).toBe("-%8");
  expect(signedPercent(0)).toBe("%0");
});
