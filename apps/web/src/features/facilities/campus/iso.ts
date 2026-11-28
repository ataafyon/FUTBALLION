// İzometrik çizim yardımcıları (saf fonksiyonlar). Zemin ızgarası birimi: 1 = bir kare.
// x sağa-aşağı, y sola-aşağı, z yukarı gider.

export const U = 22; // bir ızgara biriminin piksel genişliği
const COS = 0.866;
const ZSCALE = 0.85;

export interface Pt {
  x: number;
  y: number;
}

export function project(x: number, y: number, z = 0): Pt {
  return { x: (x - y) * COS * U, y: (x + y) * 0.5 * U - z * U * ZSCALE };
}

export function points(...pts: [number, number, number][]): string {
  return pts
    .map(([x, y, z]) => {
      const p = project(x, y, z);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");
}

/** Bir kutunun görünen üç yüzü: üst, sol-ön (y = max) ve sağ-ön (x = max). */
export function boxFaces(x: number, y: number, w: number, d: number, z0: number, h: number) {
  const z1 = z0 + h;
  return {
    top: points([x, y, z1], [x + w, y, z1], [x + w, y + d, z1], [x, y + d, z1]),
    left: points([x, y + d, z0], [x + w, y + d, z0], [x + w, y + d, z1], [x, y + d, z1]),
    right: points([x + w, y, z0], [x + w, y + d, z0], [x + w, y + d, z1], [x + w, y, z1]),
  };
}

/** Zemindeki dikdörtgen (saha, yol, otopark). */
export function flat(x: number, y: number, w: number, d: number, z = 0): string {
  return points([x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]);
}

/** Zemindeki çember (izometride elips görünür). */
export function ring(cx: number, cy: number, r: number, z = 0, steps = 20): string {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]);
  }
  return points(...pts);
}

/** Seviyeye göre görsel kademe: 1–3 → 1, 4–6 → 2, 7–9 → 3, 10 → 4. */
export function facilityTier(level: number): 1 | 2 | 3 | 4 {
  if (level >= 10) return 4;
  if (level >= 7) return 3;
  if (level >= 4) return 2;
  return 1;
}
