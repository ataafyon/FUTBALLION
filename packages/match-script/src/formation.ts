import type { PitchPoint, ScriptPlayer, Side } from "./types";

export const PITCH_CENTER = { x: 52.5, y: 34 };
export const metresBetween = (a: PitchPoint, b: PitchPoint) => Math.hypot(a.x - b.x, a.y - b.y);
export const withinPitch = ({ x, y }: PitchPoint): PitchPoint => ({
  x: Math.max(0, Math.min(105, x)), y: Math.max(0, Math.min(68, y)),
});

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const PENALTY_DEPTH = 16.5;
const PENALTY_HALF_WIDTH = 20.16;

const ownDepth = (x: number, side: Side) => side === "home" ? x : 105 - x;

export function formationPosition(player: ScriptPlayer, home: PitchPoint, ball: PitchPoint, possessionSide?: Side | null): PitchPoint {
  const depth = ownDepth(ball.x, player.side);
  const lateral = ball.y - PITCH_CENTER.y;
  if (player.role === "GK") {
    // Orta mesafede açıyı kapatır, top kaleye yaklaşınca çizgiye döner.
    const x = 2 + 7 * clamp(depth / 24, 0, 1) * clamp((63 - depth) / 39, 0, 1);
    return { x: ownDepth(x, player.side), y: PITCH_CENTER.y + lateral * x / Math.max(8, depth) };
  }

  const attacking = possessionSide === player.side;
  const shift = (depth - PITCH_CENTER.x) * 0.65 + (possessionSide ? attacking ? 5 : -5 : 0);
  // Topa koşan oyuncuların arkasındaki takım bloğu biraz daha sıkı kalır.
  const homeDepth = ownDepth(home.x, player.side);
  const x = PITCH_CENTER.x + (homeDepth - PITCH_CENTER.x) * 0.90 + shift;
  const behindBall = player.role === "DF" && depth >= PITCH_CENTER.x ? depth - 2 : 104;
  const offset = home.y - PITCH_CENTER.y;
  const width = (possessionSide ? attacking ? 1.14 : 0.82 : 1) - Math.abs(lateral) * 0.004;
  return {
    x: ownDepth(clamp(x, 9, behindBall), player.side),
    y: PITCH_CENTER.y + lateral * 0.34 + offset * width,
  };
}

export function inPenaltyArea(point: PitchPoint, side: Side, inset = 0): PitchPoint {
  return {
    x: ownDepth(clamp(ownDepth(point.x, side), inset, PENALTY_DEPTH - inset), side),
    y: clamp(point.y, PITCH_CENTER.y - PENALTY_HALF_WIDTH + inset, PITCH_CENTER.y + PENALTY_HALF_WIDTH - inset),
  };
}

export const PLAYER_MAX_SPEED = 7.97;
export const PLAYER_ACCELERATION = 4;

export function approachMs(distance: number) {
  const rampDistance = PLAYER_MAX_SPEED ** 2 / PLAYER_ACCELERATION;
  return 1000 * (distance < rampDistance
    ? 2 * Math.sqrt(distance / PLAYER_ACCELERATION)
    : 2 * PLAYER_MAX_SPEED / PLAYER_ACCELERATION + (distance - rampDistance) / PLAYER_MAX_SPEED);
}
