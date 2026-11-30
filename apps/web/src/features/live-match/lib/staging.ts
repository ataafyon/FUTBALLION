import { isStrike, positionsAt, type PlayerPosition } from "@futballion/match-motion";
import { PLAYER_ACCELERATION, type MatchScript, type ScriptAction } from "@futballion/match-script";
import { blendPose, headerLift, impactAt, keeperPose, locomotionPose, poseFor, smoothWeight } from "../../match-3d/animation";
import { createFigure, figureAppearance, type MechPose } from "../../match-3d/figure/model";
import { actionProgress } from "./clock";

export const BALL_RADIUS = 0.28;
const figure = createFigure("player");
const rightLeg = figure.children!.find((joint) => joint.angle === "hipR")!;
const rightKnee = rightLeg.children![0];
const boot = rightKnee.parts.find((part) => part.kind === "boot")!;
const torso = figure.children!.find((joint) => joint.angle === "torsoLean")!;
const head = torso.children!.find((joint) => joint.angle === "head")!;
const face = head.parts.find((part) => part.kind === "head")!;

export function playerAnimation(action: ScriptAction | undefined, ms: number, playerId: string) {
  return action?.actor === playerId && ms >= action.t && ms < action.t + action.duration
    ? action
    : undefined;
}

const BLEND_MS = 200;
const WINDUP_MS = 300;
const neutralGait = locomotionPose(0, 0);
const stopBlendSpeed = PLAYER_ACCELERATION * BLEND_MS / 1000;

export function playerPose(
  action: ScriptAction | undefined, ms: number, motion: PlayerPosition, matchAction?: ScriptAction,
): MechPose {
  const { speed, distance, strideOffset, goalkeeper, lateralSpeed, threatened, diveSide } = motion;
  // Son 200 ms'lik fren hızında duruşa yaklaş. Poz, oynatma geçmişine bağlı kalmasın.
  let gait = speed === 0 ? neutralGait : locomotionPose(distance, speed, strideOffset, goalkeeper ? lateralSpeed : 0);
  if (speed > 0 && speed < stopBlendSpeed) {
    gait = blendPose(neutralGait, gait, smoothWeight(speed / stopBlendSpeed));
  }
  let pose = gait;
  if (!action && matchAction && goalkeeper && threatened) {
    const progress = actionProgress(matchAction, ms);
    const impact = strikeTime(matchAction) ?? matchAction.t + matchAction.duration * 0.5;
    const entry = Math.max(1, Math.min(BLEND_MS, impact - matchAction.t));
    const weight = smoothWeight((ms - matchAction.t) / entry)
      * smoothWeight((matchAction.t + matchAction.duration - ms) / BLEND_MS);
    if (weight > 0) pose = blendPose(gait, keeperPose(progress, diveSide, false), weight);
  }
  if (action && action.kind !== "dribble" && action.kind !== "substitution") {
    const impact = impactAt(action.kind);
    const time = strikeTime(action);
    const start = time === undefined ? action.t : Math.max(action.t, time - WINDUP_MS);
    const progress = time === undefined || impact === null ? actionProgress(action, ms)
      : ms < time ? impact * smoothWeight((ms - start) / (time - start))
        : impact + (1 - impact) * smoothWeight((ms - time) / (action.t + action.duration - time));
    const entry = time === undefined ? BLEND_MS : Math.min(BLEND_MS, time - start);
    const exit = time === undefined ? BLEND_MS : Math.min(BLEND_MS, action.t + action.duration - time);
    const blend = smoothWeight((ms - start) / entry) * smoothWeight((action.t + action.duration - ms) / exit);
    const clip = action.kind === "save"
      ? keeperPose(progress, diveSide, !action.ball || Math.hypot(action.ball.to.x - action.ball.from.x, action.ball.to.y - action.ball.from.y) <= 1)
      : poseFor(action.kind, progress, speed / 8);
    pose = blendPose(gait, clip, blend);
  }
  return { ...pose, hipL: -pose.hipL, hipR: -pose.hipR, head: pose.headTilt };
}

export function playerFacing(player: PlayerPosition, action?: ScriptAction) {
  // Sahnenin mevcut iki parametreli cagrisi icin imza korunur.
  void action;
  return player.facing;
}

function strikeTime(action: ScriptAction) {
  const impact = impactAt(action.kind);
  if (impact !== null && action.windupMs !== undefined && action.windupMs > 0) return action.t + action.windupMs;
  return impact === null ? undefined : action.t + action.duration * impact;
}

export function playerLift(action: ScriptAction | undefined, ms: number): number {
  return action?.kind === "header" ? headerLift(ms - strikeTime(action)!) : 0;
}

const groundPasses = new Set(["kickoff", "pass", "free_kick", "long_ball", "corner"]);

export function ballRelease(script: MatchScript, action?: ScriptAction, withPlayerLift = false) {
  if (!action?.ball || !action.actor || (!isStrike(action.kind) && action.kind !== "tackle" && action.kind !== "interception")) return;
  const ms = strikeTime(action);
  if (ms === undefined) return;
  const player = positionsAt(script, ms).players[action.actor];
  if (!player || (action.windupMs !== undefined && Math.hypot(player.x - action.ball.from.x, player.y - action.ball.from.y) > 1.2)) return;
  const pose = playerPose(action, ms, player);
  const facing = playerFacing(player, action);
  const header = action.kind === "header";
  const [upper, lower, part] = header ? [torso, head, face] : [rightLeg, rightKnee, boot];
  const upperAngle = header ? pose.torsoLean : pose.hipR;
  const lowerAngle = upperAngle + (header ? pose.head : pose.kneeR);
  const { heightScale } = figureAppearance(action.actor);
  const front = part.at[2] + part.size[2] / 2;
  // Boy ölçeği yüzey normalinin yönünü de değiştirir.
  const normalY = -Math.sin(lowerAngle) / heightScale;
  const normalZ = Math.cos(lowerAngle);
  const radius = BALL_RADIUS / Math.hypot(normalY, normalZ);
  const forward = upper.at[2] + lower.at[1] * Math.sin(upperAngle) + lower.at[2] * Math.cos(upperAngle)
    + part.at[1] * Math.sin(lowerAngle) + front * Math.cos(lowerAngle) + radius * normalZ;
  const height = heightScale * (figure.at[1] + upper.at[1] + lower.at[1] * Math.cos(upperAngle) - lower.at[2] * Math.sin(upperAngle)
    + part.at[1] * Math.cos(lowerAngle) - front * Math.sin(lowerAngle)) + radius * normalY;
  return {
    ms,
    contact: {
      x: player.x + forward * Math.cos(facing) + upper.at[0] * Math.sin(facing),
      y: player.y + forward * Math.sin(facing) - upper.at[0] * Math.cos(facing),
      z: Math.max(0, height + (withPlayerLift ? playerLift(action, ms) : 0) - BALL_RADIUS),
    },
  };
}

export function stagedBallAt(
  _script: MatchScript,
  action: ScriptAction | undefined,
  ms: number,
  original: ReturnType<typeof positionsAt>["ball"],
  release: ReturnType<typeof ballRelease>,
) {
  void _script;
  if (!action?.ball || !release || ms < action.t || ms >= action.t + action.duration) return original;
  if (ms <= release.ms) {
    const start = action.windupMs === undefined ? action.t : Math.max(action.t, release.ms - 150);
    const approach = release.ms - start - (action.windupMs === undefined ? 25 : 0);
    const reach = smoothWeight((ms - start) / Math.max(1, approach));
    if (reach === 1) return release.contact;
    return {
      x: action.ball.from.x + (release.contact.x - action.ball.from.x) * reach,
      y: action.ball.from.y + (release.contact.y - action.ball.from.y) * reach,
      z: release.contact.z * reach,
    };
  }

  const progress = (ms - release.ms) / (action.t + action.duration - release.ms);
  const rolling = action.ball.height === 0 && groundPasses.has(action.kind);
  // Sabit fren ivmesiyle yatay hiz azalir ve top hedefte durur.
  const travel = rolling ? progress * (2 - progress) : progress;
  const { contact } = release;
  return {
    x: contact.x + (action.ball.to.x - contact.x) * travel,
    y: contact.y + (action.ball.to.y - contact.y) * travel,
    z: contact.z * (rolling ? (1 - travel) ** 4 : 1 - travel) + 4 * action.ball.height * progress * (1 - progress),
  };
}

export function stagedBallSpin(action: ScriptAction, ms: number, release: NonNullable<ReturnType<typeof ballRelease>>) {
  if (!action.ball) return { x: 0, y: 0, z: 0 };
  const progress = Math.max(0, Math.min(1, (ms - release.ms) / (action.t + action.duration - release.ms)));
  const rolling = action.ball.height === 0 && groundPasses.has(action.kind);
  const dx = action.ball.to.x - release.contact.x;
  const dy = action.ball.to.y - release.contact.y;
  if (progress === 0) return { x: 0, y: 0, z: 0 };
  const turn = rolling ? progress * (2 - progress) / BALL_RADIUS : progress * 0.45;
  return { x: dy * turn, y: action.ball.height * progress, z: -dx * turn };
}
