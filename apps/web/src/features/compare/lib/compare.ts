import {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_LABELS,
  ATTRIBUTE_MAX,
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

export function radarPoints(values: readonly number[], center: number, radius: number) {
  return values.map((value, index) => {
    const angle = (index * 2 * Math.PI) / values.length;
    const distance = (value / ATTRIBUTE_MAX) * radius;
    return {
      x: center + Math.sin(angle) * distance,
      y: center - Math.cos(angle) * distance,
    };
  });
}

export function formatDifference(difference: number): string {
  if (difference === 0) return "0";
  return difference > 0 ? `+${difference}` : `−${Math.abs(difference)}`;
}
