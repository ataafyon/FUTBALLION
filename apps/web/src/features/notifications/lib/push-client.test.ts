import { describe, expect, it } from "vitest";
import { base64UrlToBytes, needsHomeScreen } from "./push-client";

describe("base64UrlToBytes", () => {
  it("base64url (dolgusuz, - ve _) doğru çözülür", () => {
    expect([...base64UrlToBytes("-_8")]).toEqual([0xfb, 0xff]);
    expect([...base64UrlToBytes("AQID")]).toEqual([1, 2, 3]);
  });
});

describe("needsHomeScreen", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile Safari/604.1";
  it("iPhone'da ana ekrana eklenmeden bildirim yok", () => {
    expect(needsHomeScreen(iphone, false)).toBe(true);
    expect(needsHomeScreen(iphone, true)).toBe(false);
    expect(needsHomeScreen("Mozilla/5.0 (Linux; Android 14) Chrome/131", false)).toBe(false);
  });
});
