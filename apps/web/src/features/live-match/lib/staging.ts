import { positionsAt, type PlayerPosition } from "@futballion/match-motion";
import type { MatchScript, ScriptAction } from "@futballion/match-script";
import { impactAt, poseFor } from "../../match-3d/animation";
import { createFigure, type MechPose } from "../../match-3d/figure/model";
import { actionProgress } from "./clock";

export const BALL_RADIUS = 0.28;
const figure = createFigure("player");
const rightLeg = figure.children!.find((joint) => joint.angle === "hipR")!;
const rightKnee = rightLeg.children![0];
const boot = rightKnee.parts.at(-1)!;
const torso = figure.children!.find((joint) => joint.angle === "torsoLean")!;
const head = torso.children!.find((joint) => joint.angle === "head")!;
const face = head.parts[2];

export function playerAnimation(action: ScriptAction | undefined, ms: number, playerId: string) {
  return action?.actor === playerId && ms >= action.t && ms < action.t + action.duration
    ? action
    : undefined;
}

export function playerPose(action: ScriptAction | undefined, ms: number, speed: number): MechPose {
  const kind = action?.kind ?? (speed > 0.1 ? "run" : "idle");
  const progress = action && kind !== "dribble" && kind !== "substitution"
    ? actionProgress(action, ms)
    : (ms / 600) % 1;
  const pose = poseFor(kind, progress, Math.min(1, speed / 7));
  return { ...pose, hipL: -pose.hipL, hipR: -pose.hipR, head: pose.headTilt };
}

export function playerFacing(player: PlayerPosition, action?: ScriptAction) {
  const path = action?.ball;
  const dx = path ? path.to.x - path.from.x : 0;
  const dy = path ? path.to.y - path.from.y : 0;
  return dx || dy ? Math.atan2(dy, dx) : player.facing;
}

const kicks = new Set(["kickoff", "pass", "long_ball", "shot", "corner", "free_kick", "penalty", "tackle", "interception"]);

export function ballRelease(script: MatchScript, action?: ScriptAction) {
  if (!action?.ball || !action.actor || (action.kind !== "header" && !kicks.has(action.kind))) return;
  const impact = impactAt(action.kind);
  if (impact === null) return;
  const ms = action.t + action.duration * impact;
  const player = positionsAt(script, ms).players[action.actor];
  if (!player) return;
  const pose = playerPose(action, ms, player.speed);
  const facing = playerFacing(player, action);
  const header = action.kind === "header";
  const [upper, lower, part] = header ? [torso, head, face] : [rightLeg, rightKnee, boot];
  const upperAngle = header ? pose.torsoLean : pose.hipR;
  const lowerAngle = upperAngle + (header ? pose.head : pose.kneeR);
  const front = part.at[2] + part.size[2] / 2 + BALL_RADIUS;
  const forward = lower.at[1] * Math.sin(upperAngle) + part.at[1] * Math.sin(lowerAngle) + front * Math.cos(lowerAngle);
  const height = upper.at[1] + lower.at[1] * Math.cos(upperAngle) + part.at[1] * Math.cos(lowerAngle) - front * Math.sin(lowerAngle);
  return {
    ms,
    contact: {
      x: player.x + forward * Math.cos(facing) + upper.at[0] * Math.sin(facing),
      y: player.y + forward * Math.sin(facing) - upper.at[0] * Math.cos(facing),
      z: Math.max(0, height - BALL_RADIUS),
    },
  };
}

export function stagedBallAt(
  script: MatchScript,
  action: ScriptAction | undefined,
  ms: number,
  original: ReturnType<typeof positionsAt>["ball"],
  release: ReturnType<typeof ballRelease>,
) {
  if (!action?.ball || !release || ms < action.t || ms >= action.t + action.duration) return original;
  if (ms <= release.ms) return release.contact;

  // Varış noktası ve uçuş eğrisi korunur. Uçuş temas karesinde başlar.
  const progress = (ms - release.ms) / (action.t + action.duration - release.ms);
  const remaining = 1 - progress;
  const path = positionsAt(script, action.t + progress * action.duration).ball;
  return {
    x: path.x + (release.contact.x - action.ball.from.x) * remaining,
    y: path.y + (release.contact.y - action.ball.from.y) * remaining,
    z: path.z + release.contact.z * remaining,
  };
}
