import type { PitchPoint, ScriptPlayer, Side } from "./types";

export const PITCH_CENTER = { x: 52.5, y: 34 };
export const metresBetween = (a: PitchPoint, b: PitchPoint) => Math.hypot(a.x - b.x, a.y - b.y);
export const withinPitch = ({ x, y }: PitchPoint): PitchPoint => ({
  x: Math.max(0, Math.min(105, x)), y: Math.max(0, Math.min(68, y)),
});

export function formationPosition(player: ScriptPlayer, home: PitchPoint, ball: PitchPoint, side?: Side | null, threatY?: number) {
  if (player.role === "GK") {
    const shift = ((threatY ?? ball.y) - home.y) * (threatY === undefined ? 0.22 : 0.75);
    return { x: home.x, y: home.y + Math.max(-5, Math.min(5, shift)) };
  }
  const support = side ? (side === player.side ? 4 : -3) * (player.side === "home" ? 1 : -1) : 0;
  return withinPitch({
    x: home.x + (ball.x - PITCH_CENTER.x) * 0.36 + support,
    y: home.y + (ball.y - PITCH_CENTER.y) * 0.36,
  });
}

export const PLAYER_MAX_SPEED = 7.97;
export const PLAYER_ACCELERATION = 4;

export function approachMs(distance: number) {
  const rampDistance = PLAYER_MAX_SPEED ** 2 / PLAYER_ACCELERATION;
  return 1000 * (distance < rampDistance
    ? 2 * Math.sqrt(distance / PLAYER_ACCELERATION)
    : 2 * PLAYER_MAX_SPEED / PLAYER_ACCELERATION + (distance - rampDistance) / PLAYER_MAX_SPEED);
}
