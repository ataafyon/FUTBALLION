import { GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH } from "../../scene/geometry";
import { pitchMarkings } from "./PitchMarkings";

export const mowingPatterns = ["vertical", "horizontal", "checker", "diagonal", "circular", "center-ring"] as const;
export type MowingPattern = typeof mowingPatterns[number];

export function grassTextureSize(ultra: boolean) {
  return ultra ? 4096 : 2048;
}

function noise(x: number, y: number) {
  const key = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  return (Math.imul(key ^ (key >>> 13), 1274126177) >>> 24) / 255;
}

function noiseLayer(size: number, cells: number) {
  const offsets = new Uint16Array(size);
  const weights = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const cell = i * cells / size;
    offsets[i] = Math.floor(cell);
    const t = cell - offsets[i]!;
    weights[i] = t * t * (3 - 2 * t);
  }
  const stride = cells + 1;
  const grid = Float32Array.from({ length: stride ** 2 }, (_, i) => noise(i % stride, Math.floor(i / stride)));
  return (x: number, y: number) => {
    const start = offsets[y]! * stride + offsets[x]!;
    const a = grid[start]! + (grid[start + 1]! - grid[start]!) * weights[x]!;
    const b = grid[start + stride]! + (grid[start + stride + 1]! - grid[start + stride]!) * weights[x]!;
    return a + (b - a) * weights[y]!;
  };
}

const stripe = (metres: number) => (Math.floor(metres / (PITCH_WIDTH / 8)) & 1) * 2 - 1;

export function generateGrass(size: number, pattern: MowingPattern) {
  const color = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(color.length);
  const broad = noiseLayer(size, 9);
  const medium = noiseLayer(size, 109);
  for (let y = 0; y < size; y++) {
    const z = (0.5 - (y + 0.5) / size) * PITCH_WIDTH;
    const along = stripe(z + PITCH_WIDTH / 2);
    const mouth = Math.max(0, 1 - Math.abs(z) / GOAL_WIDTH);
    for (let x = 0; x < size; x++) {
      const length = ((x + 0.5) / size - 0.5) * PITCH_LENGTH;
      const radius = Math.sqrt(length * length + z * z);
      const across = stripe(length + PITCH_LENGTH / 2);
      const cut = pattern === "vertical" ? along : pattern === "horizontal" ? across
        : pattern === "checker" ? across * along : pattern === "diagonal" ? stripe((length + z) * Math.SQRT1_2)
        : pattern === "center-ring" && radius <= pitchMarkings.circleRadius
          ? (Math.floor(radius / 2.3) % 2 ? -1 : 1) : pattern === "center-ring" ? across * along : stripe(radius);

      // Aynı lif alanının eğimi, normal haritasının iki yatay bileşenini verir.
      const grain = noise(x, y >> 1);
      const wear = Math.max(
        Math.max(0, 1 - radius / pitchMarkings.circleRadius),
        Math.max(0, 1 - (pitchMarkings.halfLength - Math.abs(length)) / pitchMarkings.goalAreaDepth) * mouth,
      );
      const shade = 211 + cut * 19 + (broad(x, y) - 0.5) * 20
        + (medium(x, y) - 0.5) * 22 + (grain - 0.5) * 25;
      const index = (y * size + x) * 4;
      color[index] = Math.min(255, shade + wear * 15);
      color[index + 1] = Math.min(255, shade - wear * 16);
      color[index + 2] = Math.min(255, shade - wear * 7);
      color[index + 3] = cut > 0 ? 255 : 0;
      const nx = (grain - noise(x + 1, y >> 1)) * 0.24 * (1 - wear * 0.65);
      const ny = (grain - noise(x, (y + 2) >> 1)) * 0.36 * (1 - wear * 0.65) + cut * 0.025;
      normal[index] = Math.round(127.5 * (1 + nx));
      normal[index + 1] = Math.round(127.5 * (1 + ny));
      normal[index + 2] = Math.round(127.5 * (1 + Math.sqrt(1 - nx * nx - ny * ny)));
      normal[index + 3] = 255;
    }
  }
  return { color, normal };
}
