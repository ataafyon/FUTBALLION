import { ATTRIBUTE_MAX } from "@futballion/shared";

/** İlk eksen yukarı bakar, kalan eksenler saat yönünde eşit aralıklarla yerleşir. */
export function radarPoints(values: readonly number[], center: number, radius: number) {
  return values.map((value, index) => {
    const angle = (2 * Math.PI * index) / values.length - Math.PI / 2;
    const distance = (value / ATTRIBUTE_MAX) * radius;
    return {
      x: center + Math.cos(angle) * distance,
      y: center + Math.sin(angle) * distance,
    };
  });
}
