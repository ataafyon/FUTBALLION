/** Ekranda gösterilen özellik değeri. Antrenman özellikleri küsuratlı yapar; tam sayı gösterilir. */
export function shownAttribute(value: number): number {
  return Math.round(value);
}
