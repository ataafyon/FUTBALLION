import { describe, expect, it } from "vitest";
import { buildErrorReport, cleanPath, createReportLimiter, deviceFamily, MESSAGE_LIMIT, scrub, STACK_LINES } from "./error-report";

const UA_ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0 Mobile Safari/537.36";
const UA_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const UA_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

describe("scrub — kişisel bilgiler temizlenir", () => {
  it("e-posta, UUID, JWT, uzun anahtar ve URL sorgu dizesi", () => {
    const dirty = "ali.veli@ornek.com 3fa85f64-5717-4562-b3fc-2c963f66afa6 eyJhbGciOi.eyJzdWIiOiIx.abc_DEF-123 "
      + "https://futballion.app/mac/canli?token=gizli&user=5#x " + "a".repeat(40);
    const clean = scrub(dirty);
    expect(clean).not.toMatch(/ali\.veli|@ornek|3fa85f64|eyJ|token=|gizli|user=5|#x/);
    expect(clean).toContain("https://futballion.app/mac/canli");
    expect(clean).toContain("[e-posta]");
    expect(clean).toContain("[kimlik]");
    expect(clean).toContain("[anahtar]");
  });
});

describe("cleanPath", () => {
  it("sorgu dizesi ve parça atılır, kimlikler maskelenir", () => {
    expect(cleanPath("/mac/3fa85f64-5717-4562-b3fc-2c963f66afa6?seed=4#t")).toBe("/mac/[kimlik]");
    expect(cleanPath("https://futballion.app/oyuncu/123456?x=1")).toBe("/oyuncu/[sayı]");
    expect(cleanPath("/mac/canli")).toBe("/mac/canli");
  });
});

describe("deviceFamily — sürüm yok, sadece aile", () => {
  it.each([
    [UA_ANDROID, "Samsung Internet", "Android"],
    [UA_IOS, "Safari", "iOS"],
    [UA_WIN, "Chrome", "Windows"],
  ])("%#", (ua, browser, os) => {
    expect(deviceFamily(ua)).toEqual({ browser, os });
  });
});

describe("buildErrorReport", () => {
  it("kişisel bilgileri temizler; mesaj ≤ 300, yığın ≤ 10 satır", () => {
    const error = new Error(`Kullanıcı ayse@futbol.tr (id 3fa85f64-5717-4562-b3fc-2c963f66afa6) bulunamadı ${"x".repeat(400)}`);
    error.stack = Array.from({ length: 25 }, (_, i) => `at fn${i} (https://futballion.app/_next/a.js?v=${i}:1:2)`).join("\n");
    const report = buildErrorReport({
      kind: "react", error, path: "/kadro?kulup=3fa85f64-5717-4562-b3fc-2c963f66afa6", userAgent: UA_ANDROID,
      renderer: "Adreno (TM) 740", quality: "auto", fps: 41.237,
    });
    const json = JSON.stringify(report);
    expect(json).not.toMatch(/ayse@|futbol\.tr|3fa85f64|kulup=|\?v=/);
    expect(report.message.length).toBeLessThanOrEqual(MESSAGE_LIMIT);
    expect(report.stack.split("\n")).toHaveLength(STACK_LINES);
    expect(report).toMatchObject({ kind: "react", path: "/kadro", browser: "Samsung Internet", os: "Android", renderer: "Adreno (TM) 740", fps: 41.2 });
  });

  it("raporda kullanıcı kimliği, e-posta, IP veya tam URL alanı yok", () => {
    const report = buildErrorReport({ kind: "error", error: "x", path: "/", userAgent: UA_WIN });
    expect(Object.keys(report).sort()).toEqual(
      ["browser", "fps", "kind", "message", "os", "path", "quality", "qualityDrops", "renderer", "stack"],
    );
  });

  it("Error olmayan değerler de güvenle yazılır", () => {
    expect(buildErrorReport({ kind: "unhandledrejection", error: { code: 5 }, path: "/", userAgent: "" }).message).toBe('{"code":5}');
    expect(buildErrorReport({ kind: "error", path: "/", userAgent: "", fps: Number.NaN }).fps).toBeNull();
  });
});

describe("createReportLimiter", () => {
  it("dakikada en çok 5; pencere geçince yeniden izin verir", () => {
    const allow = createReportLimiter();
    const results = Array.from({ length: 7 }, (_, i) => allow(1000 + i));
    expect(results).toEqual([true, true, true, true, true, false, false]);
    expect(allow(1000 + 60_000)).toBe(true);
  });
});
