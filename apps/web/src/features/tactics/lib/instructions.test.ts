import { DEFAULT_TEAM_INSTRUCTIONS } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { INSTRUCTIONS, instructionKeys, isInstructionValue } from "./instructions";

describe("taktik talimatları", () => {
  it("her talimat için etiket ve açıklama verir", () => {
    expect([...instructionKeys].sort()).toEqual(Object.keys(DEFAULT_TEAM_INSTRUCTIONS).sort());
    for (const key of instructionKeys) {
      expect(INSTRUCTIONS[key].label).not.toBe("");
      for (const [label, description] of Object.values(INSTRUCTIONS[key].options) as [string, string][]) {
        expect(label).not.toBe("");
        expect(description).not.toBe("");
      }
      expect(isInstructionValue(key, DEFAULT_TEAM_INSTRUCTIONS[key])).toBe(true);
    }
  });

  it("yalnızca o talimatın kendi seçeneklerini kabul eder", () => {
    expect(isInstructionValue("style", "attacking")).toBe(true);
    expect(isInstructionValue("style", "high")).toBe(false);
    expect(isInstructionValue("passing", "toString")).toBe(false);
    expect(isInstructionValue("tempo", 1)).toBe(false);
    expect(isInstructionValue("tempo", null)).toBe(false);
  });
});
