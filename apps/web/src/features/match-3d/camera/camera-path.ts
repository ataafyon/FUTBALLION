import type { PitchPoint, ScriptAction } from "@futballion/match-script";
import { CENTER, GOAL_HEIGHT, GOAL_WIDTH, MIDFIELD, PITCH_LENGTH } from "../scene/geometry";

export type CameraMode = "broadcast" | "overhead" | "behind-player";
export type CameraVector = readonly [x: number, vertical: number, z: number];

export interface CameraPose {
  position: CameraVector;
  target: CameraVector;
  velocity?: { position: CameraVector; target: CameraVector };
}

export interface CameraContext {
  actorPosition?: PitchPoint;
  actorDirection?: PitchPoint;
  replayGoal?: ScriptAction;
  timeMs?: number;
}

export interface CameraFrame {
  pose: CameraPose;
  trackingPose?: CameraPose;
  timeMs: number;
  cut?: ScriptAction;
}

export const BROADCAST_FOV = 35;
export const MOBILE_BROADCAST_FOV = 28;
const rise = Math.sin(32 * Math.PI / 180);
const setback = Math.cos(32 * Math.PI / 180);
const wideDistance = 24;
const safeSlope = 0.68 * Math.tan(MOBILE_BROADCAST_FOV * Math.PI / 360);
const safeAspect = 1.6;
const mobileRise = Math.sin(37 * Math.PI / 180);
const mobileSetback = Math.cos(37 * Math.PI / 180);
const mobileDistanceScale = 0.97;
export const BROADCAST_POSITION = [0, wideDistance * rise, wideDistance * setback] as const;
const still = [0, 0, 0] as const;

type CameraBall = PitchPoint & { z?: number };

function groundPoint(point: PitchPoint, height: number): CameraVector {
  return [point.x - MIDFIELD, height, point.y - CENTER];
}

function fitDistance(point: CameraVector, x: number, z: number, margin: number): number {
  const lateral = point[2] - z;
  // Telefonun daha dik açısı ve dar merceği kadraj için alt sınırı belirler.
  const depth = mobileRise * point[1] + mobileSetback * lateral;
  const vertical = mobileSetback * point[1] - mobileRise * lateral;
  return (depth + Math.max(Math.abs(point[0] - x) / safeAspect, Math.abs(vertical)) / (safeSlope * margin))
    / mobileDistanceScale;
}

export function mobileBroadcastPosition([x, height, z]: CameraVector): CameraPose {
  const distance = height / rise;
  const center = z - distance * setback;
  return {
    position: [x, distance * mobileDistanceScale * mobileRise, center + distance * mobileDistanceScale * mobileSetback],
    target: [x, 0, center],
  };
}

function sidePose(x: number, z: number, distance: number): CameraPose {
  return { position: [x, distance * rise, z + distance * setback], target: [x, 0, z] };
}

function broadcastSubjects(ball: CameraBall, actor: PitchPoint, action?: ScriptAction): CameraVector[] {
  const important = action?.highlight === true;
  const goalX = action?.side === "home" ? PITCH_LENGTH : 0;
  const shot = action?.kind === "shot" || action?.kind === "header" || action?.kind === "goal"
    || action?.kind === "penalty" || action?.kind === "penalty_missed";
  const inBox = Math.abs(actor.x - goalX) <= 16.5 && Math.abs(actor.y - CENTER) <= 20.16;
  const subjects = [groundPoint(ball, (ball.z ?? 0) + 0.28), groundPoint(actor, 0.9)];
  if (important && action.ball) subjects.push(groundPoint(action.ball.to, 0.9));
  if (shot && action.side && inBox) {
    subjects.push(
      [goalX - MIDFIELD, GOAL_HEIGHT, -GOAL_WIDTH / 2],
      [goalX - MIDFIELD, GOAL_HEIGHT, GOAL_WIDTH / 2],
    );
  }
  return subjects;
}

function requiredDistance(subjects: CameraVector[], x: number, z: number): number {
  let distance = 0;
  for (let index = 0; index < subjects.length; index++) {
    distance = Math.max(distance, fitDistance(subjects[index], x, z, index < 2 ? 1 : 1.35));
  }
  return distance;
}

function broadcastPose(ball: CameraBall, focus: PitchPoint, subjects: CameraVector[], important: boolean): CameraPose {
  // Top, oyuncu ve varsa hedefin arasına bak. Saha uçlarında kamera sahanın içine dönük kalsın.
  let [minX, , minZ] = subjects[0];
  let maxX = minX;
  let maxZ = minZ;
  for (let index = 1; index < subjects.length; index++) {
    const [x, , z] = subjects[index];
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const x = Math.max(-51, Math.min(51, centerX + (focus.x - ball.x) * 0.2));
  const z = Math.max(-33, Math.min(33, centerZ + (focus.y - ball.y) * 0.2));
  const distance = Math.max(important ? 21 : wideDistance, requiredDistance(subjects, x, z));
  return sidePose(x, z, distance);
}

function keepSubjectsInFrame(tracking: CameraPose, desired: CameraPose, subjects: CameraVector[]): CameraPose {
  const [x, , z] = tracking.target;
  const distance = tracking.position[1] / rise;
  if (requiredDistance(subjects, x, z) <= distance) return tracking;
  // Ani top geçişinde yayı sürdür, görüntüde ise gerektiği kadar yeni kadraja yaklaş.
  let low = 0;
  let high = 1;
  const desiredDistance = desired.position[1] / rise;
  for (let step = 0; step < 8; step++) {
    const mix = (low + high) / 2;
    const nextX = x + (desired.target[0] - x) * mix;
    const nextZ = z + (desired.target[2] - z) * mix;
    const nextDistance = distance + (desiredDistance - distance) * mix;
    if (requiredDistance(subjects, nextX, nextZ) <= nextDistance) high = mix;
    else low = mix;
  }
  const nextX = x + (desired.target[0] - x) * high;
  const nextZ = z + (desired.target[2] - z) * high;
  return sidePose(nextX, nextZ, distance + (desiredDistance - distance) * high);
}

function predictBall(ball: PitchPoint, action?: ScriptAction, timeMs?: number): PitchPoint {
  if (!action?.ball || timeMs === undefined) return ball;
  const remaining = action.t + action.duration - timeMs;
  if (remaining <= 0) return ball;
  const dx = action.ball.to.x - ball.x;
  const dy = action.ball.to.y - ball.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return ball;
  const weight = Math.min(1, 300 / remaining, 8 / distance);
  return { x: ball.x + dx * weight, y: ball.y + dy * weight };
}

function closeUp(mode: CameraMode, action?: ScriptAction): boolean {
  return mode !== "broadcast" && action?.highlight === true && action.kind === "celebration";
}

export function getCameraPose(
  mode: CameraMode,
  ball: CameraBall,
  action?: ScriptAction,
  context: CameraContext = {},
): CameraPose {
  // Senaryo koordinatlarını merkezli 3B sahneye çevir: x uzunluk, z genişlik.
  const focus = predictBall(ball, action, context.timeMs);
  const x = focus.x - 52.5;
  const z = focus.y - 34;
  const actor = context.actorPosition ?? action?.ball?.from ?? ball;
  const actorX = actor.x - 52.5;
  const actorZ = actor.y - 34;

  if (context.replayGoal) {
    const goal = context.replayGoal;
    const goalX = goal.side === null ? (goal.ball?.to.x ?? ball.x) : goal.side === "home" ? 105 : 0;
    const end = goalX < 52.5 ? -1 : 1;
    return { position: [end * 66, 13, 8], target: [x, 1, z] };
  }

  if (closeUp(mode, action)) {
    return { position: [actorX + 4, 3.5, actorZ + 6], target: [actorX, 1.2, actorZ] };
  }

  const zoom = action?.highlight ? 0.86 : 1;
  if (mode === "overhead") {
    return { position: [x, 75 * zoom, z + 0.1], target: [x, 0, z] };
  }
  if (mode === "behind-player") {
    const path = action?.ball;
    const fallback = action?.side === "away" ? -1 : 1;
    const dx = context.actorDirection?.x ?? (path ? path.to.x - path.from.x : fallback);
    const dz = context.actorDirection?.y ?? (path ? path.to.y - path.from.y : 0);
    const length = Math.hypot(dx, dz);
    const forwardX = length ? dx / length : fallback;
    const forwardZ = length ? dz / length : 0;
    return {
      position: [actorX - forwardX * 9 * zoom, 4 * zoom, actorZ - forwardZ * 9 * zoom],
      target: [actorX + forwardX * 5 + (focus.x - ball.x), 1.2, actorZ + forwardZ * 5 + (focus.y - ball.y)],
    };
  }

  return broadcastPose(ball, focus, broadcastSubjects(ball, actor, action), action?.highlight === true);
}

export function smoothCameraPose(previous: CameraPose, next: CameraPose, deltaSeconds: number, mode?: CameraMode): CameraPose {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return previous;
  const time = Math.min(deltaSeconds, 0.1);
  // Oyuncu değişiminde yayın açısından daha uzun bir geçiş kullan.
  const frequency = mode === "behind-player" ? 5.5 : 7;
  const decay = Math.exp(-frequency * time);
  const spring = (from: CameraVector, to: CameraVector, speed: CameraVector, maxSpeed: number) => {
    const step = (axis: 0 | 1 | 2) => {
      const offset = from[axis] - to[axis];
      const impulse = speed[axis] + frequency * offset;
      return {
        movement: to[axis] + (offset + impulse * time) * decay - from[axis],
        velocity: (speed[axis] - frequency * impulse * time) * decay,
      };
    };
    const x = step(0);
    const y = step(1);
    const z = step(2);
    // Senaryodaki büyük konum değişimlerinde kare başına hareketi sınırla.
    const distance = Math.hypot(x.movement, y.movement, z.movement);
    const scale = distance > maxSpeed * time ? maxSpeed * time / distance : 1;
    return {
      value: [from[0] + x.movement * scale, from[1] + y.movement * scale, from[2] + z.movement * scale] as const,
      velocity: [x.velocity * scale, y.velocity * scale, z.velocity * scale] as const,
    };
  };
  const position = spring(previous.position, next.position, previous.velocity?.position ?? still, 71.9);
  const target = spring(previous.target, next.target, previous.velocity?.target ?? still, 89.9);
  return { position: position.value, target: target.value,
    velocity: { position: position.velocity, target: target.velocity } };
}

export function advanceCameraFrame(
  previous: CameraFrame | undefined,
  mode: CameraMode,
  ball: CameraBall,
  timeMs: number,
  deltaSeconds: number,
  action?: ScriptAction,
  context: CameraContext = {},
): CameraFrame {
  const subjects = mode === "broadcast" && !context.replayGoal
    ? broadcastSubjects(ball, context.actorPosition ?? action?.ball?.from ?? ball, action)
    : undefined;
  const target = subjects
    ? broadcastPose(ball, predictBall(ball, action, timeMs), subjects, action?.highlight === true)
    : getCameraPose(mode, ball, action, { ...context, timeMs });
  const cut = context.replayGoal ?? (closeUp(mode, action) ? action : undefined);
  const elapsedMs = previous ? timeMs - previous.timeMs : 0;
  // Zaman okuyucusu sarma sinyali vermiyor. 4× oynatma ve saat yuvarlaması için pay bırak.
  const seek = elapsedMs < 0 || elapsedMs > 4000 * deltaSeconds + 8;
  const enteringCut = previous && cut && cut !== previous.cut
    && (context.replayGoal !== undefined || previous.timeMs < cut.t);
  const trackingPose = !previous || seek || enteringCut || (subjects && !previous.trackingPose)
    ? target
    : smoothCameraPose((subjects && previous.trackingPose) || previous.pose, target, deltaSeconds, mode);
  if (subjects && trackingPose !== target) {
    // İki yay aynı adımda ilerlese de hız sınırları farklı olduğundan yan açıyı yeniden kur.
    const [x, , z] = trackingPose.target;
    const aligned = sidePose(x, z, trackingPose.position[1] / rise);
    return { pose: keepSubjectsInFrame(aligned, target, subjects), trackingPose, timeMs, cut };
  }
  return { pose: trackingPose, trackingPose: subjects ? trackingPose : undefined, timeMs, cut };
}
