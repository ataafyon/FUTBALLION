// Ekranlarda tutarlı Türkçe gösterim: para, sayı, yüzde ve göreli zaman.
// Saf fonksiyonlar; "şimdi" her zaman parametre olarak verilir.

const LOCALE = "tr-TR";

/**
 * Oyunun para birimi (GAME_DESIGN §12, finans kararı #40). `ECONOMY_BALANCE` ile aynı olmalı.
 * AS = Aslan.
 */
export const CURRENCY = { code: "AS", name: "Aslan" } as const;

/** Kısaltmalar: bin (Bn), milyon (Mn), milyar (Mr). */
const SHORT_UNITS = [
  { value: 1e9, label: "Mr" },
  { value: 1e6, label: "Mn" },
  { value: 1e3, label: "Bn" },
] as const;

function numberFormat(minimumFractionDigits: number, maximumFractionDigits: number): Intl.NumberFormat {
  return new Intl.NumberFormat(LOCALE, { minimumFractionDigits, maximumFractionDigits });
}

/** "12.000", "1.234,5" (Türkçe binlik nokta, ondalık virgül). Sıfıra yuvarlanan eksi değer "-0" değil "0" yazılır. */
export function formatNumber(value: number, maximumFractionDigits = 0): string {
  if (!Number.isFinite(value)) return "–";
  const text = numberFormat(0, maximumFractionDigits).format(value);
  return /[1-9]/.test(text) ? text : text.replace(/^[-−]/, "");
}

/**
 * Sayıyı kısaltır: 1.250.000 → "1,25 Mn", 12.500 → "12,5 Bn", 850 → "850".
 * Yuvarlama bir üst birime taşarsa (999.999 → 1.000 Bn) bir üst birim kullanılır: "1 Mn".
 */
export function formatShortNumber(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return "–";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const factor = 10 ** maximumFractionDigits;
  for (let i = 0; i < SHORT_UNITS.length; i++) {
    const unit = SHORT_UNITS[i]!;
    if (abs < unit.value) continue;
    const scaled = Math.round((abs / unit.value) * factor) / factor;
    const bigger = SHORT_UNITS[i - 1];
    if (scaled >= 1000 && bigger) {
      return `${sign}${formatNumber(Math.round((abs / bigger.value) * factor) / factor, maximumFractionDigits)} ${bigger.label}`;
    }
    return `${sign}${formatNumber(scaled, maximumFractionDigits)} ${unit.label}`;
  }
  // 1000'den küçük: tam sayıya yuvarla; yuvarlanınca 1000 olursa "1 Bn".
  const rounded = Math.round(abs);
  if (rounded === 0) return "0";
  if (rounded >= 1000) return `${sign}1 Bn`;
  return `${sign}${formatNumber(rounded)}`;
}

/** "1.250.000 AS" veya kısa: "1,25 Mn AS". Para kuruşsuz gösterilir. */
export function formatMoney(amount: number, options: { short?: boolean } = {}): string {
  if (!Number.isFinite(amount)) return `– ${CURRENCY.code}`;
  const text = options.short ? formatShortNumber(amount) : formatNumber(Math.round(amount));
  return `${text} ${CURRENCY.code}`;
}

/**
 * Oranı yüzde olarak yazar: 0.85 → "%85", 0.125 → "%12,5" (Türkçede % başa gelir).
 * Girdi 0–1 arası orandır.
 */
export function formatPercent(ratio: number, maximumFractionDigits = 1): string {
  if (!Number.isFinite(ratio)) return "–";
  const value = Math.round(ratio * 100 * 10 ** maximumFractionDigits) / 10 ** maximumFractionDigits;
  return `%${formatNumber(value, maximumFractionDigits)}`;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Göreli zaman: "az önce", "5 dk önce", "3 sa önce", "3 gün önce", "2 hafta önce", "4 ay önce", "1 yıl önce".
 * Gelecek için: "az sonra", "5 dk sonra", "2 gün sonra".
 */
export function formatRelativeTime(date: Date | string, now: Date): string {
  const time = typeof date === "string" ? Date.parse(date) : date.getTime();
  if (!Number.isFinite(time)) return "–";
  const diff = now.getTime() - time;
  const future = diff < 0;
  const abs = Math.abs(diff);
  if (abs < MINUTE) return future ? "az sonra" : "az önce";

  let text: string;
  if (abs < HOUR) text = `${Math.floor(abs / MINUTE)} dk`;
  else if (abs < DAY) text = `${Math.floor(abs / HOUR)} sa`;
  else if (abs < 7 * DAY) text = `${Math.floor(abs / DAY)} gün`;
  else if (abs < 30 * DAY) text = `${Math.floor(abs / (7 * DAY))} hafta`;
  else if (abs < 365 * DAY) text = `${Math.floor(abs / (30 * DAY))} ay`;
  else text = `${Math.floor(abs / (365 * DAY))} yıl`;
  return `${text} ${future ? "sonra" : "önce"}`;
}
