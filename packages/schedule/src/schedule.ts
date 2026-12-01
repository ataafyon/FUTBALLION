// Maç takvimi ve geri sayım hesapları. Kaynak: docs/GAME_DESIGN.md §5
// Saf fonksiyonlar: "şimdi" her zaman parametre olarak verilir, böylece test edilebilir.
import type { Fixture } from "@futballion/shared";

/** Europe/Istanbul sabit UTC+3 (yaz saati uygulaması yok). */
export const ISTANBUL_UTC_OFFSET_HOURS = 3;

/**
 * GAME_DESIGN §5: kadro ve taktik maçın kendi başlama saatinde kilitlenir (erken kilit yok).
 * Sunucudaki `lock_tactic_at_kickoff` tetikleyicisiyle aynı kural.
 */
export const LINEUP_LOCK_MINUTES = 0;

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const MONTHS_TR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"] as const;
/** getUTCDay() sırası: 0 = Pazar. */
const WEEKDAYS_TR = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"] as const;

function toTime(value: Date | string): number {
  const time = (typeof value === "string" ? new Date(value) : value).getTime();
  if (Number.isNaN(time)) {
    throw new Error(`Geçersiz tarih: ${String(value)}`);
  }
  return time;
}

/**
 * Henüz oynanmamış (result = null) ve başlama zamanı geçmemiş en yakın maçı bulur.
 * Tam başlama anındaki maç hâlâ "sıradaki" sayılır. Yoksa null döner.
 */
export function nextKickoff(fixtures: readonly Fixture[], now: Date): Fixture | null {
  const nowTime = now.getTime();
  let best: Fixture | null = null;
  let bestTime = Infinity;
  for (const fixture of fixtures) {
    if (fixture.result !== null) continue;
    const time = toTime(fixture.kickoffAt);
    if (time >= nowTime && time < bestTime) {
      best = fixture;
      bestTime = time;
    }
  }
  return best;
}

/** Maçın başlama saati geldiyse (veya geçtiyse) kadro kilitlidir. */
export function isLineupLocked(kickoffAt: Date | string, now: Date): boolean {
  return now.getTime() >= toTime(kickoffAt) - LINEUP_LOCK_MINUTES * MINUTE_MS;
}

/**
 * Kalan süreyi Türkçe yazar: "1 gün 3 sa 12 dk".
 * - Dakikalar aşağı yuvarlanır; gün 0 ise gün, gün ve saat 0 ise saat yazılmaz.
 * - 1 dakikadan az kaldıysa "1 dk'dan az", süre bittiyse (0 veya eksi) "0 dk".
 */
export function formatCountdown(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0 dk";
  if (ms < MINUTE_MS) return "1 dk'dan az";

  const days = Math.floor(ms / DAY_MS);
  const hours = Math.floor((ms % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((ms % HOUR_MS) / MINUTE_MS);

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} gün`);
  if (days > 0 || hours > 0) parts.push(`${hours} sa`);
  parts.push(`${minutes} dk`);
  return parts.join(" ");
}

/** Başlama zamanını İstanbul saatiyle yazar: "1 Ara Sal, 21:00". */
export function formatKickoffTr(iso: string): string {
  // UTC zamanına 3 saat ekleyip UTC alanlarını okumak = İstanbul yerel saati.
  const local = new Date(toTime(iso) + ISTANBUL_UTC_OFFSET_HOURS * HOUR_MS);
  const day = local.getUTCDate();
  const month = MONTHS_TR[local.getUTCMonth()];
  const weekday = WEEKDAYS_TR[local.getUTCDay()];
  const hh = String(local.getUTCHours()).padStart(2, "0");
  const mm = String(local.getUTCMinutes()).padStart(2, "0");
  return `${day} ${month} ${weekday}, ${hh}:${mm}`;
}
