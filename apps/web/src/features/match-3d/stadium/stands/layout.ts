import { MIDFIELD, PITCH_LENGTH, PITCH_WIDTH } from "../../scene/geometry";
import { TUNNEL_WIDTH } from "../perimeter/layout";

export type Point = [number, number, number];
export type Supporters = "home" | "away";
export const tierBreak = 9;
export const rowCount = 18;
export const roofHeight = 17;

export function rowAt(row: number) {
  const upper = row >= tierBreak;
  return { depth: row * 0.94 + (upper ? 1.65 : 0), height: 0.38 + row * 0.55 + (upper ? 1.75 : 0) };
}

// Köşeler dışa doğru genişler. Bitişik modüller her sırada aynı sınırı paylaşır.
export function rim(depth: number, height: number): Point[] {
  const edge = 8 + depth;
  const bevel = 9 + depth * 0.5;
  return [
    [-edge + bevel, height, -edge], [PITCH_LENGTH + edge - bevel, height, -edge],
    [PITCH_LENGTH + edge, height, -edge + bevel], [PITCH_LENGTH + edge, height, PITCH_WIDTH + edge - bevel],
    [PITCH_LENGTH + edge - bevel, height, PITCH_WIDTH + edge], [-edge + bevel, height, PITCH_WIDTH + edge],
    [-edge, height, PITCH_WIDTH + edge - bevel], [-edge, height, -edge + bevel],
  ];
}

export function standPoint(section: number, along: number, depth: number, height: number): Point {
  const points = rim(depth, height);
  const [x, y, z] = points[section];
  const [endX, , endZ] = points[(section + 1) % points.length];
  return [x + (endX - x) * along, y, z + (endZ - z) * along];
}

export const sections = rim(0, 0).map(([x, , z], index, points) => ({
  index,
  length: Math.hypot(points[(index + 1) % points.length][0] - x, points[(index + 1) % points.length][2] - z),
  side: (index === 5 ? "away" : "home") as Supporters,
}));

export function standBays(section: typeof sections[number], tunnel: boolean) {
  const count = Math.ceil(section.length / 13);
  const halfTunnel = (TUNNEL_WIDTH / 2 + 0.4) / (MIDFIELD * 2 - 2);
  const spans = tunnel && section.index === 0
    ? [[0, 0.5 - halfTunnel], [0.5 + halfTunnel, 1]] : [[0, 1]];
  return spans.flatMap(([start, end]) => {
    const steps = Math.ceil(count * (end - start));
    const width = (end - start) / steps;
    return Array.from({ length: steps }, (_, i) => [start + i * width, start + (i + 1) * width] as const);
  });
}

export const crowdDensities = { empty: 0, sparse: 0.25, medium: 0.52, high: 0.8, full: 1 } as const;
export type CrowdDensity = keyof typeof crowdDensities;

export function seatNoise(index: number) {
  const mixed = Math.imul(index ^ (index >>> 16), 0x45d9f3b);
  const hash = Math.imul(mixed ^ (mixed >>> 16), 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

export function occupiedSeats<T extends { rank: number }>(seats: readonly T[], density: CrowdDensity, ratio = 1) {
  return [...seats].sort((a, b) => a.rank - b.rank).slice(0, Math.round(seats.length * crowdDensities[density] * ratio));
}

type Seat = {
  at: Point;
  section: number;
  side: Supporters;
  rank: number;
  shade: number;
  yaw: number;
};

export function standSeats(lowQuality: boolean, rows = rowCount) {
  const seats: Seat[] = [];
  for (const section of sections) {
    for (let row = 0; row < rows; row++) {
      const { depth, height } = rowAt(row);
      for (const [start, end] of standBays(section, row < 4)) {
        const aisle = Math.min(0.22 * (end - start), 1.25 / section.length);
        const count = Math.max(1, Math.floor((end - start - aisle) * section.length / (lowQuality ? 1.35 : 0.66)));
        for (let i = 0; i < count; i++) {
          const along = start + (end - start - aisle) * (i + 0.5) / count;
          const id = seats.length + 1;
          seats.push({
            at: standPoint(section.index, along, depth + 0.42, height),
            section: section.index, side: section.side, rank: seatNoise(id),
            shade: seatNoise(id + 10377), yaw: -section.index * Math.PI / 4,
          });
        }
      }
    }
  }
  return seats;
}
