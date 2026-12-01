import { matchVisualSeed, type Lighting } from "./environment";

export const lightPresets = {
  day: { sky: 0.52, fill: 1.7, key: 0.48, cross: 0.54 },
  evening: { sky: 0.21, fill: 1.54, key: 0.26, cross: 0.66 },
  night: { sky: 0, fill: 1.42, key: 0.15, cross: 0.78 },
} satisfies Record<Lighting, { sky: number; fill: number; key: number; cross: number }>;

export function createRain(seed: number) {
  const drops = new Float32Array(768 * 6);
  for (let i = 0; i < drops.length; i += 6) {
    const x = (matchVisualSeed(`${seed}:x:${i}`) / 2 ** 32 - 0.5) * 112;
    const y = matchVisualSeed(`${seed}:y:${i}`) / 2 ** 32 * 22 + 0.5;
    const z = (matchVisualSeed(`${seed}:z:${i}`) / 2 ** 32 - 0.5) * 75;
    drops.set([x, y, z, x + 0.09, y - 0.65, z], i);
  }
  return drops;
}
