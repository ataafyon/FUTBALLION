import { describe, expect, it } from "vitest";
import { fairplayReason } from "./fairplay-reasons";

describe("fairplayReason", () => {
  it("bilinen türün açıklamasını verir", () => {
    expect(fairplayReason("shared-device")).toBe("Aynı cihazı kullanan kulüpler");
    expect(fairplayReason("quick-buyback")).toBe("Oyuncunun kısa sürede eski kulübüne satılması");
  });

  it("bilinmeyen ve nesnenin yerleşik adlarında genel metni verir", () => {
    for (const kind of ["yeni-tur", "constructor", "toString", "__proto__", "hasOwnProperty"]) {
      expect(fairplayReason(kind)).toBe("Adil oyun işareti");
    }
  });
});
