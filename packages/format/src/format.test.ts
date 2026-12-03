import { describe, expect, it } from "vitest";
import { CURRENCY, formatMoney, formatNumber, formatPercent, formatRelativeTime, formatShortNumber } from "./index";

describe("formatNumber", () => {
  it("Türkçe binlik ayırıcı nokta, ondalık virgül", () => {
    expect(formatNumber(12000)).toBe("12.000");
    expect(formatNumber(1234567)).toBe("1.234.567");
    expect(formatNumber(1234.56, 1)).toBe("1.234,6");
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(-2500)).toBe("-2.500");
  });

  it("geçersiz sayıda tire", () => {
    expect(formatNumber(Number.NaN)).toBe("–");
    expect(formatNumber(Infinity)).toBe("–");
  });
});

describe("formatShortNumber", () => {
  it("Bn, Mn, Mr kısaltmaları", () => {
    expect(formatShortNumber(850)).toBe("850");
    expect(formatShortNumber(12500)).toBe("12,5 Bn");
    expect(formatShortNumber(1250000)).toBe("1,25 Mn");
    expect(formatShortNumber(3000000)).toBe("3 Mn");
    expect(formatShortNumber(2750000000)).toBe("2,75 Mr");
  });

  it("yuvarlama bir üst birime taşınca üst birim kullanılır", () => {
    expect(formatShortNumber(999999)).toBe("1 Mn");
    expect(formatShortNumber(999.7)).toBe("1 Bn");
    expect(formatShortNumber(999_999_999)).toBe("1 Mr");
  });

  it("eksi sayılar", () => {
    expect(formatShortNumber(-1250000)).toBe("-1,25 Mn");
  });

  it("milyardan büyükler Mr ile, binlik ayırıcıyla", () => {
    expect(formatShortNumber(1_500_000_000_000)).toBe("1.500 Mr");
  });
});

describe("formatMoney", () => {
  it("tam gösterim", () => {
    expect(formatMoney(1250000)).toBe("1.250.000 AS");
    expect(formatMoney(99.6)).toBe("100 AS");
  });

  it("kısa gösterim", () => {
    expect(formatMoney(1250000, { short: true })).toBe("1,25 Mn AS");
    expect(formatMoney(45000, { short: true })).toBe("45 Bn AS");
  });

  it("para birimi tek sabitten gelir", () => {
    expect(CURRENCY).toEqual({ code: "AS", name: "Aslan" });
    expect(formatMoney(5).endsWith(` ${CURRENCY.code}`)).toBe(true);
  });
});

describe("formatPercent", () => {
  it("Türkçede % başta", () => {
    expect(formatPercent(0.85)).toBe("%85");
    expect(formatPercent(0.125)).toBe("%12,5");
    expect(formatPercent(1)).toBe("%100");
    expect(formatPercent(0)).toBe("%0");
    expect(formatPercent(0.3333, 0)).toBe("%33");
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-12-01T18:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;

  it("geçmiş", () => {
    expect(formatRelativeTime(ago(30_000), now)).toBe("az önce");
    expect(formatRelativeTime(ago(5 * MIN), now)).toBe("5 dk önce");
    expect(formatRelativeTime(ago(3 * HOUR + 59 * MIN), now)).toBe("3 sa önce");
    expect(formatRelativeTime(ago(3 * DAY), now)).toBe("3 gün önce");
    expect(formatRelativeTime(ago(15 * DAY), now)).toBe("2 hafta önce");
    expect(formatRelativeTime(ago(120 * DAY), now)).toBe("4 ay önce");
    expect(formatRelativeTime(ago(400 * DAY), now)).toBe("1 yıl önce");
  });

  it("sınırlar: 59 sn az önce, 60 sn 1 dk", () => {
    expect(formatRelativeTime(ago(59_999), now)).toBe("az önce");
    expect(formatRelativeTime(ago(60_000), now)).toBe("1 dk önce");
    expect(formatRelativeTime(ago(DAY), now)).toBe("1 gün önce");
  });

  it("gelecek", () => {
    expect(formatRelativeTime(new Date(now.getTime() + 20_000), now)).toBe("az sonra");
    expect(formatRelativeTime(new Date(now.getTime() + 2 * DAY), now)).toBe("2 gün sonra");
  });

  it("metin tarih ve geçersiz tarih", () => {
    expect(formatRelativeTime("2026-12-01T17:55:00Z", now)).toBe("5 dk önce");
    expect(formatRelativeTime("tarih-değil", now)).toBe("–");
  });
});

describe("sıfıra yuvarlanan eksi değerler", () => {
  it("\"-0\" yerine \"0\" yazar, gerçek eksi değerleri korur", () => {
    expect(formatNumber(-0.4)).toBe("0");
    expect(formatNumber(-0.04, 1)).toBe("0");
    expect(formatNumber(-0.6)).toBe("-1");
    expect(formatShortNumber(-0.4)).toBe("0");
    expect(formatShortNumber(-1500)).toBe("-1,5 Bn");
    expect(formatMoney(-0.3)).toBe(`0 ${CURRENCY.code}`);
    expect(formatMoney(-0.3, { short: true })).toBe(`0 ${CURRENCY.code}`);
    expect(formatPercent(-0.00001)).toBe("%0");
    expect(formatPercent(-0.05)).toBe("%-5");
  });
});
