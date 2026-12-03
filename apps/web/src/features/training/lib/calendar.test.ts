import { matchWindow, SEGMENTED_BROADCAST_MINUTES } from "@futballion/training";
import { describe, expect, it } from "vitest";
import { addDays, calendarMatch, localDay, localTime, slotTime, weekStart } from "./calendar";

describe("antrenman takvimi tarih yardımcıları", () => {
  it("günü İstanbul saatine göre verir", () => {
    expect(localDay(Date.parse("2026-12-01T20:59:00Z"))).toBe("2026-12-01");
    expect(localDay(Date.parse("2026-12-01T21:30:00Z"))).toBe("2026-12-02");
    expect(localDay(new Date("2026-12-31T21:00:00Z"))).toBe("2027-01-01");
  });

  it("gün eklerken ay ve yıl sınırını geçer", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
  });

  it("hafta pazartesi başlar, pazar günü önceki pazartesiye bağlanır", () => {
    expect(weekStart(new Date("2026-11-30T09:00:00Z"))).toBe("2026-11-30");
    expect(weekStart(new Date("2026-12-02T09:00:00Z"))).toBe("2026-11-30");
    expect(weekStart(new Date("2026-12-06T20:00:00Z"))).toBe("2026-11-30");
    // Pazar UTC 21:30, İstanbul'da pazartesi 00:30: yeni hafta.
    expect(weekStart(new Date("2026-12-06T21:30:00Z"))).toBe("2026-12-07");
  });

  it("dakikayı iki haneli saat olarak yazar", () => {
    expect(slotTime(0)).toBe("00:00");
    expect(slotTime(9 * 60 + 5)).toBe("09:05");
    expect(slotTime(1425)).toBe("23:45");
  });

  it("maç saatini, ısınmayı ve bitişi İstanbul saatiyle yazar", () => {
    const kickoff = "2026-12-02T17:00:00Z";
    const window = matchWindow(Date.parse(kickoff), SEGMENTED_BROADCAST_MINUTES);
    expect(localTime(Date.parse(kickoff))).toBe("20:00");
    expect(calendarMatch(kickoff)).toEqual({
      kickoff: "20:00", warmup: localTime(window.start), end: localTime(window.end),
    });
    expect(window.start).toBeLessThan(Date.parse(kickoff));
    expect(window.end).toBeGreaterThan(Date.parse(kickoff));
  });
});
