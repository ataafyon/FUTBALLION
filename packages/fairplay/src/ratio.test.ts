import { expect, it } from "vitest";
import { ratioText } from "./rules";

it("oranı Türkçe ondalık virgülle ve tek basamakla yazar", () => {
  expect(ratioText(4)).toBe("4,0");
  expect(ratioText(2.25)).toBe("2,3");
  expect(ratioText(0.04)).toBe("0,0");
  expect(ratioText(12.5)).toBe("12,5");
});
