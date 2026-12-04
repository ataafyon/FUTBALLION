// GEL-12 (#315): pil tasarrufu. Pil azsa (ve şarjda değilse) ya da kullanıcı seçerse:
// 3D en çok 30 fps çizilir, gölge ve yüksek kalite kapanır.

export const BATTERY_SAVER_KEY = "futballion.battery-saver";
export const SAVER_FPS = 30;
export const LOW_BATTERY = 0.2;

export type BatterySaverChoice = "auto" | "on" | "off";

export function parseBatterySaverChoice(value: string | null): BatterySaverChoice {
  return value === "on" || value === "off" ? value : "auto";
}

export function batterySaverActive(choice: BatterySaverChoice, battery: { level: number; charging: boolean } | null): boolean {
  if (choice !== "auto") return choice === "on";
  return battery !== null && !battery.charging && battery.level <= LOW_BATTERY;
}

/**
 * Kare sınırlayıcı: verilen zaman damgasında (ms) kare çizilsin mi?
 * Ekran 60/120 Hz olsa da saniyede en çok `fps` kare geçer. Küçük zamanlama sapmaları biriktirilmez.
 */
export function createFrameLimiter(fps: number) {
  const interval = 1000 / fps;
  let last = -Infinity;
  return (timestamp: number): boolean => {
    const gap = timestamp - last;
    // 1 ms pay: ekran yenilemesindeki küçük titreşimler kare kaçırtmasın.
    if (gap < interval - 1) return false;
    // Düzenli akışta hedefi sabit adımla ilerlet; uzun duraklamadan sonra yetişmeye çalışma.
    last = gap < interval * 2 ? last + interval : timestamp;
    return true;
  };
}
