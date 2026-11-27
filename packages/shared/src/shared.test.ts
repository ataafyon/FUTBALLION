import { describe, expect, it } from "vitest";
import {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_LABELS,
  FACILITY_LABELS,
  FACILITY_TYPES,
  ROUNDS_PER_SEASON,
  STARTING_ATTRIBUTE,
  STARTING_ATTRIBUTES,
  type AttributeKey,
} from "./index";

const ALL_KEYS = Object.keys(ATTRIBUTE_LABELS) as AttributeKey[];

describe("ortak sözleşme", () => {
  it("yeni oyuncunun tüm özellikleri 50", () => {
    expect(Object.keys(STARTING_ATTRIBUTES).sort()).toEqual([...ALL_KEYS].sort());
    for (const value of Object.values(STARTING_ATTRIBUTES)) {
      expect(value).toBe(STARTING_ATTRIBUTE);
    }
    expect(STARTING_ATTRIBUTE).toBe(50);
  });

  it("her özellik tam olarak bir grupta", () => {
    const grouped = Object.values(ATTRIBUTE_GROUPS).flatMap((g) => g.attributes);
    expect([...grouped].sort()).toEqual([...ALL_KEYS].sort());
  });

  it("her tesisin Türkçe adı var", () => {
    expect(Object.keys(FACILITY_LABELS).sort()).toEqual([...FACILITY_TYPES].sort());
  });

  it("16 takımlı çift devre lig 30 hafta sürer", () => {
    expect(ROUNDS_PER_SEASON).toBe(30);
  });
});
