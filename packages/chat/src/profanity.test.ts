import { describe, expect, it } from "vitest";
import { PROFANITY_WORDS } from "./profanity";

describe("küfür listesi", () => {
  it("boş değil ve tekrar eden kelime yok", () => {
    expect(PROFANITY_WORDS.length).toBeGreaterThan(0);
    expect(new Set(PROFANITY_WORDS).size).toBe(PROFANITY_WORDS.length);
  });

  it("her kelime Türkçe küçük harfli, tek kelime ve boşluksuz", () => {
    for (const word of PROFANITY_WORDS) {
      expect(word).toBe(word.toLocaleLowerCase("tr"));
      expect(word).toMatch(/^\p{L}+$/u);
    }
  });
});
