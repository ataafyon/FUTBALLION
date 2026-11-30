import { CENTER, MIDFIELD, PITCH_LENGTH, PITCH_WIDTH } from "../../scene/geometry";

export type Point = [number, number, number];
export type Box = { at: Point; size: Point };
export const box = (x: number, y: number, z: number, w: number, h: number, d: number): Box =>
  ({ at: [x, y, z], size: [w, h, d] });

export const GRASS_MARGIN = 5;
export const grassRunoff = [
  ...[-GRASS_MARGIN / 2, PITCH_WIDTH + GRASS_MARGIN / 2].map((z) =>
    box(MIDFIELD, -0.035, z, PITCH_LENGTH + 2 * GRASS_MARGIN, 0.01, GRASS_MARGIN)),
  ...[-GRASS_MARGIN / 2, PITCH_LENGTH + GRASS_MARGIN / 2].map((x) =>
    box(x, -0.035, CENTER, GRASS_MARGIN, 0.01, PITCH_WIDTH)),
];
export const TUNNEL_TARGET: Point = [MIDFIELD, 0, -7.35];
export const TUNNEL_WIDTH = 5.6;
export const BENCH_WIDTH = 10;
export const benches = [-10, 10].map((offset) => ({
  x: MIDFIELD + offset,
  z: -6,
  seats: Array.from({ length: 9 }, (_, i) => ({
    role: i === 0 ? "coach" as const : "substitute" as const,
    at: [MIDFIELD + offset + (i - 4) * 1.05, 0.48, -5.95] as Point,
  })),
}));

export const technicalLines = benches.flatMap(({ x }) => [
  box(x, -0.02, -3.12, 11, 0.012, 0.12),
  box(x, -0.02, -4.65, 11, 0.012, 0.12),
  ...[-5.44, 5.44].map((dx) => box(x + dx, -0.02, -3.885, 0.12, 0.012, 1.53)),
]);

export const walkways = [
  box(MIDFIELD, -0.07, -6.5, PITCH_LENGTH + 16, 0.06, 3),
  box(MIDFIELD, -0.07, PITCH_WIDTH + 6.5, PITCH_LENGTH + 16, 0.06, 3),
  box(-6.5, -0.07, CENTER, 3, 0.06, PITCH_WIDTH + 10),
  box(PITCH_LENGTH + 6.5, -0.07, CENTER, 3, 0.06, PITCH_WIDTH + 10),
];

const farSections = [[0, MIDFIELD - 16], [MIDFIELD + 16, PITCH_LENGTH]];
export const barriers = [
  ...farSections.map(([a, b]) => box((a + b) / 2, 0.38, -6.7, b - a, 0.76, 0.22)),
  box(MIDFIELD, 0.38, PITCH_WIDTH + 6.7, PITCH_LENGTH, 0.76, 0.22),
  ...[-6.7, PITCH_LENGTH + 6.7].map((x) => box(x, 0.38, CENTER, 0.22, 0.76, PITCH_WIDTH)),
];

export const BOARD_HEIGHT = 0.82;
export const BOARD_DEPTH = 0.25;
export const boards = [
  ...farSections.map(([a, b]) => ({ start: a, length: b - a, cross: -5.2, yaw: 0, end: false })),
  { start: 0, length: PITCH_LENGTH, cross: PITCH_WIDTH + 5.2, yaw: Math.PI, end: false },
  { start: 0, length: PITCH_WIDTH, cross: -5.2, yaw: Math.PI / 2, end: true },
  { start: 0, length: PITCH_WIDTH, cross: PITCH_LENGTH + 5.2, yaw: -Math.PI / 2, end: true },
].flatMap(({ start, length, cross, yaw, end }) => {
  const count = Math.ceil(length / 7);
  const span = length / count;
  return Array.from({ length: count }, (_, i) => {
    const along = start + (i + 0.5) * span;
    const width = span - 0.06;
    const at: Point = [end ? cross : along, BOARD_HEIGHT / 2, end ? along : cross];
    return { at, width, yaw, bounds: box(...at, end ? BOARD_DEPTH : width, BOARD_HEIGHT, end ? width : BOARD_DEPTH) };
  });
});

export const perimeterBounds = [
  ...walkways, ...barriers, ...technicalLines, ...boards.map(({ bounds }) => bounds),
  ...benches.map(({ x, z }) => box(x, 1.02, z, BENCH_WIDTH, 2.34, 1.8)),
  box(MIDFIELD, 1.4, -9.25, TUNNEL_WIDTH, 2.8, 4.1),
];

export function pitchClearance({ at: [x, , z], size: [w, , d] }: Box) {
  return Math.max(-x - w / 2, x - w / 2 - PITCH_LENGTH, -z - d / 2, z - d / 2 - PITCH_WIDTH);
}
