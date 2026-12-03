import {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_LABELS,
  type PlayerAttributes,
} from "@futballion/shared";

export function compareAttributes(a: PlayerAttributes, b: PlayerAttributes) {
  return Object.values(ATTRIBUTE_GROUPS).map(({ label, attributes }) => {
    const rows = attributes.map((key) => ({
      key,
      label: ATTRIBUTE_LABELS[key],
      a: a[key],
      b: b[key],
      // Antrenman özellikleri küsuratlı yapar; ekranda tam sayı gösterilir.
      // Fark, ekranda görünen sayılardan hesaplanır (50 ile 50 → 0).
      shownA: Math.round(a[key]),
      shownB: Math.round(b[key]),
      difference: Math.round(a[key]) - Math.round(b[key]),
    }));
    const totalA = rows.reduce((sum, row) => sum + row.a, 0);
    const totalB = rows.reduce((sum, row) => sum + row.b, 0);

    return {
      label,
      rows,
      averageA: totalA / rows.length,
      averageB: totalB / rows.length,
      leader: totalA === totalB ? null : totalA > totalB ? "a" as const : "b" as const,
    };
  });
}

/** Radar köşeleri oyuncu ekranıyla aynı fonksiyondan gelir; iki ekran aynı çizimi kullanır. */
export { radarPoints } from "../../player/lib/radar";

export function formatDifference(difference: number): string {
  if (difference === 0) return "0";
  return difference > 0 ? `+${difference}` : `−${Math.abs(difference)}`;
}
