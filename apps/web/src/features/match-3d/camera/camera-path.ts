import type { PitchPoint, ScriptAction } from "@futballion/match-script";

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
  timeMs: number;
  cut?: ScriptAction;
}

export const BROADCAST_POSITION = [0, 21, 41] as const;
const still = [0, 0, 0] as const;

function outsideDeadZone(value: number, radius: number): number {
  const distance = Math.abs(value) - radius;
  if (distance <= 0) return 0;
  return Math.sign(value) * distance * distance / (distance + 1);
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
  ball: PitchPoint,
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

  const goal = action?.highlight && (action.kind === "goal" || action.kind === "celebration");
  const attack = action?.highlight ? action.side === "home" ? 1 : action.side === "away" ? -1 : 0 : 0;
  const focusX = outsideDeadZone(goal ? actorX : x, 2);
  const focusZ = outsideDeadZone(goal ? actorZ : z, 3);
  const scale = goal ? 0.74 : zoom;
  return {
    position: [focusX, BROADCAST_POSITION[1] * scale, BROADCAST_POSITION[2] * scale + Math.max(0, focusZ)],
    target: [focusX + attack * 3, 0, focusZ * 0.8],
  };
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
  ball: PitchPoint,
  timeMs: number,
  deltaSeconds: number,
  action?: ScriptAction,
  context: CameraContext = {},
): CameraFrame {
  const target = getCameraPose(mode, ball, action, { ...context, timeMs });
  const cut = context.replayGoal ?? (closeUp(mode, action) ? action : undefined);
  const elapsedMs = previous ? timeMs - previous.timeMs : 0;
  // Zaman okuyucusu sarma sinyali vermiyor. 4× oynatma ve saat yuvarlaması için pay bırak.
  const seek = elapsedMs < 0 || elapsedMs > 4000 * deltaSeconds + 8;
  const enteringCut = previous && cut && cut !== previous.cut
    && (context.replayGoal !== undefined || previous.timeMs < cut.t);
  const pose = !previous || seek || enteringCut
    ? target
    : smoothCameraPose(previous.pose, target, deltaSeconds, mode);
  return { pose, timeMs, cut };
}
