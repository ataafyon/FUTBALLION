// GEL-12 (#315): telefonda tam ekran maçta ekranı yataya kilitle. Desteklenmezse sessizce geç.

type LockableOrientation = { lock?: (orientation: "landscape") => Promise<void>; unlock?: () => void };

/** Kilitlemeyi dener; başarılıysa true. Hiçbir durumda hata fırlatmaz. */
export async function lockLandscape(orientation: LockableOrientation | undefined): Promise<boolean> {
  if (!orientation || typeof orientation.lock !== "function") return false;
  try {
    await orientation.lock("landscape");
    return true;
  } catch {
    return false;
  }
}

export function unlockOrientation(orientation: LockableOrientation | undefined): void {
  try {
    orientation?.unlock?.();
  } catch {
    // Destek yok.
  }
}

/** Yön kilidi yalnızca dokunmatik telefonda denenir (bilgisayarda gerek yok). */
export function isPhone(maxTouchPoints: number, shortSide: number): boolean {
  return maxTouchPoints > 0 && shortSide < 600;
}
