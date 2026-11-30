import { isHeldSave, isStrike, positionsAt, type PlayerPosition } from "@futballion/match-motion";
import { actionAt, PLAYER_ACCELERATION, type MatchScript, type ScriptAction } from "@futballion/match-script";
import { blendPose, headerLift, impactAt, keeperPose, locomotionPose, poseFor, smoothWeight } from "../../match-3d/animation";
import { bodyFor } from "../../match-3d/character/config";
import { contactPoint } from "../../match-3d/character/pose";
import { goalClips, goalVisualAt } from "../../match-3d/stadium/goal/goal-playback";
import type { MechPose } from "../../match-3d/figure/model";
import { actionProgress } from "./clock";

export const BALL_RADIUS = 0.28;

export const prepareGoalStaging = (script: MatchScript) => goalClips(script, BALL_RADIUS);
export const stagedGoalAt = goalVisualAt;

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
    const saving = matchAction.target !== undefined && !matchAction.ball?.shot?.crossing;
    const untilContact = matchAction.t + matchAction.duration - ms;
    const ready = smoothWeight((ms - matchAction.t) / entry);
    const reach = smoothWeight(1 - untilContact / BLEND_MS);
    const weight = saving ? ready * (0.3 + 0.7 * reach) : ready * smoothWeight(untilContact / BLEND_MS);
    if (weight > 0) pose = blendPose(gait, keeperPose(saving ? 0.18 + 0.25 * reach : progress, diveSide, false), weight);
  }
  if (action?.kind === "save" && action.ball?.shot) {
    const caught = isHeldSave(action);
    const recover = smoothWeight((ms - action.t) / 520);
    const clip = keeperPose(0.43 + recover * 0.57, diveSide, caught);
    pose = blendPose(gait, clip, caught ? 1 : 1 - recover);
  } else if (action?.kind === "pass" && action.ball?.shot && goalkeeper) {
    const time = strikeTime(action) ?? action.t;
    const released = smoothWeight((ms - time) / BLEND_MS);
    const throwing = keeperPose(1, 0, true);
    const extend = smoothWeight((ms - time + WINDUP_MS) / WINDUP_MS);
    pose = blendPose({ ...throwing, elbowL: throwing.elbowL * (1 - extend),
      elbowR: throwing.elbowR * (1 - extend) }, gait, released);
  } else if (action && action.kind !== "dribble" && action.kind !== "substitution") {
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
  if (action.kind === "pass" && action.ball.shot) {
    return { ms, contact: { ...action.ball.from, z: action.ball.shot.startZ } };
  }
  const pose = playerPose(action, ms, player);
  const facing = playerFacing(player, action);
  // Temas noktası yeni karakterin iskeletinden (K-1): sağ krampon ucu ya da alın; gövde ölçüleri oyuncuya göre.
  const { point, forward: normal } = contactPoint(action.kind === "header" ? "head" : "foot", bodyFor(action.actor), pose);
  // Topun merkezi, temas yüzeyinin önünde bir top yarıçapı kadar.
  const forward = point.z + normal.z * BALL_RADIUS;
  const lateral = point.x + normal.x * BALL_RADIUS;
  const height = point.y + normal.y * BALL_RADIUS;
  return {
    ms,
    contact: {
      x: player.x + forward * Math.cos(facing) + lateral * Math.sin(facing),
      y: player.y + forward * Math.sin(facing) - lateral * Math.cos(facing),
      z: action.kind === "header" && action.ball.shot ? action.ball.shot.startZ
        : Math.max(0, height + (withPlayerLift ? playerLift(action, ms) : 0) - BALL_RADIUS),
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
  if (action && (action.kind === "miss" || action.kind === "penalty_missed")) {
    const stop = actionAt(script, action.t - 0.000001)?.ball?.shot?.stop;
    if (stop) return { ...stop, z: 0 };
  }
  const ball = action?.ball;
  if (action?.kind === "save" && ball?.shot) return original;
  if (action && ball?.shot && ms >= action.t && ms <= action.t + action.duration) {
    const launch = strikeTime(action) ?? action.t;
    release ??= { ms: launch, contact: { ...ball.from, z: ball.shot.startZ } };
    if (ms < launch && (action.kind === "pass" || action.kind === "long_ball")) {
      const drop = action.kind === "long_ball" ? smoothWeight(1 - (launch - ms) / WINDUP_MS) : 0;
      return {
        x: ball.from.x + (release.contact.x - ball.from.x) * drop,
        y: ball.from.y + (release.contact.y - ball.from.y) * drop,
        z: ball.shot.startZ + (release.contact.z - ball.shot.startZ) * drop,
      };
    }
    if (ms >= launch) {
      const progress = Math.min(1, (ms - launch) / (action.t + action.duration - launch));
      const { crossing, netImpact, arc, stop } = ball.shot;
      const end = { ...(stop ?? ball.to), z: 0, progress: 1 };
      const first = crossing ?? end;
      if (progress <= first.progress) {
        const p = progress / first.progress;
        const from = release.contact;
        return {
          x: from.x + (first.x - from.x) * p,
          y: from.y + (first.y - from.y) * p,
          z: !crossing && action.target && (action.kind === "shot" || action.kind === "header" || action.kind === "penalty")
            ? original.z + (from.z - ball.shot.startZ) * (1 - p)
            : from.z + (first.z - from.z) * p + 4 * arc * p * (1 - p),
        };
      }
      const from = netImpact && progress > netImpact.progress ? netImpact : first;
      const to = netImpact && progress <= netImpact.progress ? netImpact : end;
      const p = (progress - from.progress) / (to.progress - from.progress);
      return {
        x: from.x + (to.x - from.x) * p,
        y: from.y + (to.y - from.y) * p,
        z: from.z + (to.z - from.z) * p,
      };
    }
  }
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
