import { expect, it } from "vitest";
import { characterClips } from "../animation-clips";
import { clipLabels, defaults, roles, withProportion } from "./configuration";

it("oranı güvenli aralıkta değiştirir ve varsayılan gövdeyi korur", () => {
  expect(withProportion(defaults, "height", 2).body.height).toBe(1.06);
  expect(defaults.body.height).toBe(1);
  expect(withProportion(defaults, "headSize", NaN).body.headSize).toBe(1);
});

it("tüm rolleri ve mevcut animasyonları listeler", () => {
  expect(Object.keys(roles)).toHaveLength(8);
  expect(Object.keys(clipLabels).sort()).toEqual(Object.keys(characterClips).sort());
});
