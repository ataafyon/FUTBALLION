import { PITCH_CENTER, type PitchPoint } from "@futballion/match-script";

export const MIDFIELD = PITCH_CENTER.x;
export const CENTER = PITCH_CENTER.y;
export const PITCH_LENGTH = MIDFIELD * 2;
export const PITCH_WIDTH = CENTER * 2;
export const GOAL_WIDTH = 7.32;
export const GOAL_HEIGHT = 2.44;
export const GOAL_DEPTH = 2;

type Position = [number, number, number];

export function toScenePosition(point: PitchPoint, height = 0): Position {
  return [point.x - MIDFIELD, height, point.y - CENTER];
}

export const pitchOrigin = toScenePosition({ x: 0, y: 0 });

export function createGoalNet(segmentsAcross: number, segmentsHigh: number) {
  // Kale yerel koordinatlarında derinlik pozitif x yönündedir.
  const positions: number[] = [];
  const edge = GOAL_WIDTH / 2;
  const segment = (from: Position, to: Position) => positions.push(...from, ...to);

  for (let column = 0; column <= segmentsAcross; column++) {
    const z = -edge + GOAL_WIDTH * column / segmentsAcross;
    segment([0, GOAL_HEIGHT, z], [GOAL_DEPTH, GOAL_HEIGHT, z]);
    segment([GOAL_DEPTH, GOAL_HEIGHT, z], [GOAL_DEPTH, 0, z]);
  }

  for (let row = 0; row <= segmentsHigh; row++) {
    const y = GOAL_HEIGHT * row / segmentsHigh;
    segment([GOAL_DEPTH, y, -edge], [GOAL_DEPTH, y, edge]);
    for (const z of [-edge, edge]) {
      segment([0, y, z], [GOAL_DEPTH, y, z]);
    }
  }

  for (let column = 1; column < segmentsHigh; column++) {
    const x = GOAL_DEPTH * column / segmentsHigh;
    segment([x, GOAL_HEIGHT, -edge], [x, GOAL_HEIGHT, edge]);
    for (const z of [-edge, edge]) {
      segment([x, 0, z], [x, GOAL_HEIGHT, z]);
    }
  }

  return new Float32Array(positions);
}

export function createCrowdRow(length: number, step: number, row: number, colorIndex: number) {
  const positions: number[] = [];
  for (let seat = colorIndex; seat < Math.floor(length / step); seat += 3) {
    const stagger = (seat % 2) * step / 4;
    positions.push(-length / 2 + (seat + 0.5) * step + stagger, row * 1.2 + 0.6, row * 2.2);
  }
  return positions;
}
