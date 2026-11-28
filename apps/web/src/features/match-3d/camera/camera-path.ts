import type { PitchPoint, ScriptAction } from "@futballion/match-script";

export type CameraMode = "broadcast" | "overhead" | "behind-player";
export type CameraVector = readonly [x: number, vertical: number, z: number];

export interface CameraPose {
  position: CameraVector;
  target: CameraVector;
}

export interface CameraContext {
  actorPosition?: PitchPoint;
  actorDirection?: PitchPoint;
  replayGoal?: ScriptAction;
}

export function getCameraPose(
  mode: CameraMode,
  ball: PitchPoint,
  action?: ScriptAction,
  context: CameraContext = {},
): CameraPose {
  // Senaryo koordinatlarını merkezli 3B sahneye çevir: x uzunluk, z genişlik.
  const x = ball.x - 52.5;
  const z = ball.y - 34;
  const actor = context.actorPosition ?? action?.ball?.from ?? ball;
  const actorX = actor.x - 52.5;
  const actorZ = actor.y - 34;

  if (context.replayGoal) {
    const goal = context.replayGoal;
    const goalX = goal.side === null ? (goal.ball?.to.x ?? ball.x) : goal.side === "home" ? 105 : 0;
    const end = goalX < 52.5 ? -1 : 1;
    return { position: [end * 66, 13, 8], target: [x, 1, z] };
  }

  if (action?.kind === "goal") {
    return { position: [actorX + 4, 3.5, actorZ + 6], target: [actorX, 1.2, actorZ] };
  }

  const zoom = action?.kind === "shot" || action?.kind === "header" ? 0.86 : 1;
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
      target: [actorX + forwardX * 5, 1.2, actorZ + forwardZ * 5],
    };
  }

  return { position: [x, 32 * zoom, z + 45 * zoom], target: [x, 0, z] };
}

export function smoothCameraPose(previous: CameraPose, next: CameraPose, deltaSeconds: number): CameraPose {
  const amount = 1 - Math.exp(-5 * Math.max(0, deltaSeconds));
  const blend = (from: CameraVector, to: CameraVector): CameraVector => [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
  return { position: blend(previous.position, next.position), target: blend(previous.target, next.target) };
}
