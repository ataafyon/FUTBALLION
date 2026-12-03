import { describe, expect, it } from "vitest";
import { createRng } from "@futballion/engine";
import { COLOR_LABELS, CREST_COLORS, CREST_PATTERNS, CREST_SHAPES, CREST_SYMBOLS, randomCrest } from "./options";
import { CREST_UPLOAD_MAX_BYTES, validateCrestFile } from "./upload";

describe("rastgele arma", () => {
  it("her zaman geçerli seçenekler ve birbirinden farklı üç renk kullanır", () => {
    const rng = createRng(5);
    for (let i = 0; i < 500; i++) {
      const c = randomCrest(rng, "YLD");
      expect(CREST_SHAPES).toContain(c.shape);
      expect(CREST_PATTERNS).toContain(c.pattern);
      expect(CREST_SYMBOLS).toContain(c.symbol);
      expect(c.symbol).not.toBe("none");
      expect(CREST_COLORS).toContain(c.primaryColor);
      expect(new Set([c.primaryColor, c.secondaryColor, c.accentColor]).size).toBe(3);
      expect(c.text).toBe("YLD");
    }
  });
});

describe("logo yükleme kuralları", () => {
  it("PNG, JPG ve WEBP kabul edilir", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp"]) {
      expect(validateCrestFile({ type, size: 1000 })).toBeNull();
    }
  });

  it("başka dosya türleri reddedilir", () => {
    expect(validateCrestFile({ type: "image/gif", size: 1000 })).toMatch(/PNG/);
    expect(validateCrestFile({ type: "application/pdf", size: 1000 })).toMatch(/PNG/);
  });

  it("1 MB'tan büyük dosya reddedilir", () => {
    expect(validateCrestFile({ type: "image/png", size: CREST_UPLOAD_MAX_BYTES })).toBeNull();
    expect(validateCrestFile({ type: "image/png", size: CREST_UPLOAD_MAX_BYTES + 1 })).toMatch(/1 MB/);
  });
});

describe("arma renk adları", () => {
  it("her rengin benzersiz bir Türkçe adı vardır", () => {
    const labels = CREST_COLORS.map((color) => COLOR_LABELS[color]);
    expect(labels.every((label) => label && !label.startsWith("#"))).toBe(true);
    expect(new Set(labels).size).toBe(CREST_COLORS.length);
    expect(Object.keys(COLOR_LABELS)).toHaveLength(CREST_COLORS.length);
  });
});
