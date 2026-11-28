import { describe, expect, it } from "vitest";
import { getFullscreenMode, isIOS } from "./mode";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36";
const IPADOS = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";

describe("tam ekran modu", () => {
  it("ana ekrandan açıldıysa tuş gizlenir", () => {
    expect(getFullscreenMode({ fullscreenEnabled: true, standalone: true, userAgent: ANDROID, maxTouchPoints: 5 })).toBe(
      "hidden",
    );
  });

  it("Android ve bilgisayarda gerçek tam ekran kullanılır", () => {
    expect(getFullscreenMode({ fullscreenEnabled: true, standalone: false, userAgent: ANDROID, maxTouchPoints: 5 })).toBe(
      "native",
    );
  });

  it("iPhone'da Ana Ekrana Ekle rehberi gösterilir", () => {
    expect(getFullscreenMode({ fullscreenEnabled: false, standalone: false, userAgent: IPHONE, maxTouchPoints: 5 })).toBe(
      "ios-guide",
    );
  });

  it("iPadOS kendini Mac gibi tanıtsa da iOS sayılır", () => {
    expect(isIOS(IPADOS, 5)).toBe(true);
    expect(isIOS(IPADOS, 0)).toBe(false);
  });

  it("destek yoksa tuş gösterilmez", () => {
    expect(getFullscreenMode({ fullscreenEnabled: false, standalone: false, userAgent: ANDROID, maxTouchPoints: 0 })).toBe(
      "unsupported",
    );
  });
});
