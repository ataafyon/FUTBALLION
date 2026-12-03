import { describe, expect, it } from "vitest";
import { cupLabel } from "./bracket";

describe("kupa etiketi", () => {
  it("tur numarasına göre tur adını yazar", () => {
    expect(cupLabel(1)).toBe("Kupa · Son 16");
    expect(cupLabel(4)).toBe("Kupa · Final");
  });

  it("geçersiz turda \"undefined\" yerine sadece Kupa yazar", () => {
    for (const round of [0, 5, -1, 1.5, Number.NaN]) expect(cupLabel(round)).toBe("Kupa");
  });
});
