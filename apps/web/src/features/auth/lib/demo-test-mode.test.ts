import { describe, expect, it } from "vitest";
import { allowsDemoTestPage } from "./demo-test-mode";

describe("Yerel E2E demosu", () => {
  it("yalnızca açıkça etkinleştirilen Supabase'siz çalıştırmada demo sayfasını açar", () => {
    expect(allowsDemoTestPage("/kulup", "GET", false, "1")).toBe(true);
    expect(allowsDemoTestPage("/kulup", "HEAD", false, "1")).toBe(true);
    expect(allowsDemoTestPage("/kulup", "GET", false, "")).toBe(false);
    expect(allowsDemoTestPage("/kulup", "GET", true, "1")).toBe(false);
  });

  it("demo modunda yazma isteklerini ve çevrimiçi sayfaları açmaz", () => {
    expect(allowsDemoTestPage("/taktik", "POST", false, "1")).toBe(false);
    expect(allowsDemoTestPage("/yonetim/uyeler", "GET", false, "1")).toBe(false);
    expect(allowsDemoTestPage("/mac/123/canli", "GET", false, "1")).toBe(false);
  });
});
