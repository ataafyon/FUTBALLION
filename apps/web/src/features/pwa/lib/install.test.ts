import { describe, expect, it } from "vitest";
import { installCardMode } from "./install";

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile Safari/604.1";
const android = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";

describe("installCardMode", () => {
  it("tarayıcı kurulabilir derse düğme; iPhone'da anlatım", () => {
    expect(installCardMode({ canPrompt: true, userAgent: android, standalone: false, dismissed: false })).toBe("prompt");
    expect(installCardMode({ canPrompt: false, userAgent: iphone, standalone: false, dismissed: false })).toBe("ios");
  });

  it("uygulama olarak açıldıysa, kapatıldıysa ya da kurulum mümkün değilse kart yok", () => {
    expect(installCardMode({ canPrompt: true, userAgent: android, standalone: true, dismissed: false })).toBeNull();
    expect(installCardMode({ canPrompt: false, userAgent: iphone, standalone: false, dismissed: true })).toBeNull();
    expect(installCardMode({ canPrompt: false, userAgent: android, standalone: false, dismissed: false })).toBeNull();
  });
});
