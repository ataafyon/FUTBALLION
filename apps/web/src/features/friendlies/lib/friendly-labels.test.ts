import { describe, expect, it } from "vitest";
import { kickoffFormat, STATUS_LABELS } from "./types";

describe("dostluk maçı yazıları", () => {
  it("her teklif durumunun Türkçe yazısı var", () => {
    expect(STATUS_LABELS).toEqual({
      pending: "Bekliyor",
      accepted: "Kabul edildi",
      declined: "Reddedildi",
      withdrawn: "Geri çekildi",
      expired: "Süresi doldu",
    });
  });

  it("maç saatini İstanbul saatiyle, Türkçe gün ve ay adıyla yazar", () => {
    const text = kickoffFormat.format(new Date("2026-12-10T18:00:00Z"));
    expect(text).toContain("10 Aralık");
    expect(text).toContain("21:00");
    expect(text).toMatch(/Per/);
  });
});
