import { describe, expect, it } from "vitest";
import { createPlayerNames } from "./names";

describe("oyuncu ad listesi", () => {
  const names = createPlayerNames();

  it("her ad ile her soyadını bir kez birleştirir", () => {
    const firstNames = new Set(names.map(({ firstName }) => firstName));
    const lastNames = new Set(names.map(({ lastName }) => lastName));
    expect(names).toHaveLength(firstNames.size * lastNames.size);
    expect(new Set(names.map(({ firstName, lastName }) => `${firstName} ${lastName}`)).size).toBe(names.length);
  });

  it("bir dünyadaki tüm bot oyunculara yetecek kadar ad var", () => {
    expect(names.length).toBeGreaterThanOrEqual(48 * 25);
  });

  it("adlar boş değil, boşluk içermez ve büyük harfle başlar", () => {
    for (const { firstName, lastName } of names) {
      for (const part of [firstName, lastName]) {
        expect(part).toMatch(/^\p{Lu}\p{Ll}+$/u);
      }
    }
  });

  it("her çağrıda yeni ve aynı liste verir", () => {
    const again = createPlayerNames();
    expect(again).toEqual(names);
    expect(again).not.toBe(names);
  });
});
