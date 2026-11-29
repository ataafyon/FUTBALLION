import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { nextTuesday } from "./start-date";

// Hata sadece UTC'den ileri saat dilimlerinde görünür; testi Türkiye saatinde çalıştır.
const originalTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Europe/Istanbul";
});
afterAll(() => {
  process.env.TZ = originalTz;
});

describe("demo sezon başlangıcı", () => {
  it("Salı gece 01:30'da bir sonraki Salı'yı verir (Pazartesi değil)", () => {
    expect(nextTuesday(new Date("2026-12-01T01:30:00+03:00"))).toBe("2026-12-08");
  });

  it("haftanın her günü ve her saatinde sonuç Salı ve 1–7 gün sonrası", () => {
    const start = Date.parse("2026-11-30T00:00:00+03:00");
    for (let hour = 0; hour < 7 * 24; hour++) {
      const now = new Date(start + hour * 3_600_000);
      const result = nextTuesday(now);
      const [year, month, day] = result.split("-").map(Number);
      const date = new Date(year!, month! - 1, day!);
      expect(date.getDay()).toBe(2);
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const days = Math.round((date.getTime() - today.getTime()) / 86_400_000);
      expect(days).toBeGreaterThanOrEqual(1);
      expect(days).toBeLessThanOrEqual(7);
    }
  });
});
