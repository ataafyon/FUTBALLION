import { CENTER, GOAL_DEPTH, GOAL_HEIGHT, GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH } from "../../scene/geometry";

export const POST_RADIUS = 0.06;
export const POST_OFFSET = GOAL_WIDTH / 2 + POST_RADIUS;
export const BAR_HEIGHT = GOAL_HEIGHT + POST_RADIUS;
export const ROOF_DEPTH = 1;
export const GOAL_LINES = [0, PITCH_LENGTH] as const;
export const CORNERS = GOAL_LINES.flatMap((x) => [0, PITCH_WIDTH].map((z) => [x, 0, z] as const));
export type GoalLine = typeof GOAL_LINES[number];

export function goalPosts(line: GoalLine): [number, number, number][] {
  return [-POST_OFFSET, POST_OFFSET].map((z) => [line, BAR_HEIGHT / 2, CENTER + z]);
}

export function netDepth(height: number) {
  return GOAL_DEPTH + (ROOF_DEPTH - GOAL_DEPTH) * height / BAR_HEIGHT;
}

export const NET_WAVE_MS = 1200;
const NET_LOAD_MS = 40;
export type NetImpact = { line: GoalLine; y: number; z: number; age: number };

export function netWave(y: number, z: number, { y: hitY, z: hitZ, age }: NetImpact) {
  if (age < 0 || age >= NET_WAVE_MS) return 0;
  const distance = Math.hypot(y - hitY, z - hitZ);
  const phase = age / NET_WAVE_MS;
  const dent = 0.42 * Math.min(1, age / NET_LOAD_MS) * Math.exp(-4 * distance ** 2);
  const ripple = 0.09 * Math.sin(9 * distance - 18 * phase)
    * Math.exp(-6 * (distance - 2.6 * phase) ** 2) * Math.min(1, phase * 12);
  const anchor = Math.max(0, Math.min(1, y / 0.22, (BAR_HEIGHT - y) / 0.22, (POST_OFFSET - Math.abs(z)) / 0.22));
  return (dent + ripple) * (1 - phase) ** 2 * anchor;
}
