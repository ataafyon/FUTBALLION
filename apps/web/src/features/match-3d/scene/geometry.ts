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

export function createCrowdRow(length: number, step: number, row: number, colorIndex: number) {
  const positions: number[] = [];
  for (let seat = colorIndex; seat < Math.floor(length / step); seat += 3) {
    const stagger = (seat % 2) * step / 4;
    positions.push(-length / 2 + (seat + 0.5) * step + stagger, row * 1.2 + 0.6, row * 2.2);
  }
  return positions;
}
