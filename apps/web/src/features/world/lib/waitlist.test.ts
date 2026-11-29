import { describe, expect, it } from "vitest";
import { hasSeasonStarted, waitlistSeasonText } from "./waitlist";

const kickoff = "2026-12-10T21:00:00+03:00";
const kickoffTime = Date.parse(kickoff);

describe("sezon başlangıcı", () => {
  it("ilk maç düdüğünü başlangıç kabul eder", () => {
    expect(hasSeasonStarted(kickoffTime, kickoffTime - 1)).toBe(false);
    expect(hasSeasonStarted(kickoffTime, kickoffTime)).toBe(true);
    expect(hasSeasonStarted(kickoffTime, kickoffTime + 1)).toBe(true);
  });
});

describe("bekleme kartı", () => {
  it("fikstür belli olana kadar süre göstermez", () => {
    expect(waitlistSeasonText({ season_number: 2, kickoff_at: null }, kickoffTime))
      .toBe("2. sezon için başlangıç tarihi henüz belli değil.");
  });

  it("kalan süreyi tam güne yukarı yuvarlar", () => {
    expect(waitlistSeasonText({ season_number: 2, kickoff_at: kickoff }, kickoffTime - 90_000_000))
      .toBe("2. sezon 2 gün içinde başlıyor.");
  });

  it("başlangıç saatinde geri sayımı bitirir", () => {
    expect(waitlistSeasonText({ season_number: 2, kickoff_at: kickoff }, kickoffTime))
      .toBe("2. sezon başladı.");
  });

  it("ilk maç aynı gün oynanacaksa bir gün içinde başladığını gösterir", () => {
    expect(waitlistSeasonText({ season_number: 2, kickoff_at: kickoff }, kickoffTime - 1))
      .toBe("2. sezon 1 gün içinde başlıyor.");
  });
});
