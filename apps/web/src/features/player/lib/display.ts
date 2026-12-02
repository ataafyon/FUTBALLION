/** Ekranda gösterilen özellik değeri. Antrenman özellikleri küsuratlı yapar; tam sayı gösterilir. */
export function shownAttribute(value: number): number {
  return Math.round(value);
}

/** İşaretli yüzdeyi Türkçe ön ek biçiminde yazar: +%5, -%5, %0. */
export function signedPercent(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}%${Math.abs(value)}`;
}
