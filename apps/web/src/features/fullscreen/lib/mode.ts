// Tam ekran tuşunun ne yapacağına karar veren saf mantık.
// - "hidden": oyun zaten ana ekrandan (uygulama gibi) açılmış; tuşa gerek yok.
// - "native": tarayıcı Fullscreen API'yi destekliyor (Android, bilgisayar, iPad).
// - "ios-guide": iPhone; Apple siteye tam ekran izni vermiyor → "Ana Ekrana Ekle" rehberi.
// - "unsupported": ne API var ne iPhone; tuş gösterilmez.

export type FullscreenMode = "hidden" | "native" | "ios-guide" | "unsupported";

export interface FullscreenEnv {
  fullscreenEnabled: boolean;
  standalone: boolean;
  userAgent: string;
  maxTouchPoints: number;
}

export function isIOS(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  // iPadOS 13+ kendini Mac gibi tanıtır; dokunmatik ekranından anlaşılır.
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

export function getFullscreenMode(env: FullscreenEnv): FullscreenMode {
  if (env.standalone) return "hidden";
  if (env.fullscreenEnabled) return "native";
  if (isIOS(env.userAgent, env.maxTouchPoints)) return "ios-guide";
  return "unsupported";
}
