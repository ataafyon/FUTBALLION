import type { PlayerPosition } from "@futballion/match-motion";
import type { ScriptAction } from "@futballion/match-script";
import { LinearInterpolant, Quaternion, QuaternionKeyframeTrack, QuaternionLinearInterpolant, Vector3 } from "three";
import type { FigurePose } from "../figure/batches";
import { characterClips, clipJoints, type CharacterClip } from "./animation-clips";
import { impactAt, smoothWeight } from "./animation-keyframes";
import type { BodyParams } from "./config";
import { applyBody, resetBones } from "./customize";
import { type BoneName } from "./dims";
import { footTarget, groundHeight, LEG_SIDES, solveLeg, STRIDE, type FootPlants } from "./foot-lock";
import type { Bones } from "./rig";

const BLEND_MS = 200;
const paces = [[0, "idle"], [1.4, "walk"], [3, "jog"], [5.2, "run"], [7.4, "sprint"]] as const;
interface Layer { name: CharacterClip; phase: number; weight: number }

export function strikeTime(action: ScriptAction) {
  if (action.kind === "goal_return") return action.t + (action.windupMs ?? 0);
  const impact = impactAt(action.kind);
  return impact === null ? undefined : action.t + (action.windupMs ?? action.duration * impact);
}

export function actionLayer(action: ScriptAction, name: CharacterClip, ms: number, impact = impactAt(action.kind)): Layer {
  const end = action.t + action.duration;
  const contact = impact === null ? undefined : strikeTime(action) ?? action.t + action.duration * impact;
  const start = contact === undefined ? action.t : Math.max(action.t, contact - 300);
  const before = contact === undefined || ms < contact;
  const from = before ? start : contact;
  const to = before ? contact ?? end : end;
  const fraction = to > from ? smoothWeight((ms - from) / (to - from)) : Number(ms >= from);
  const phase = impact === null ? fraction : before ? impact * fraction : impact + (1 - impact) * fraction;
  const entering = Math.min(BLEND_MS, (contact ?? end) - start);
  const leaving = Math.min(BLEND_MS, end - (contact ?? start));
  const weight = ms < start || ms >= end ? 0
    : smoothWeight(entering > 0 ? (ms - start) / entering : 1) *
      smoothWeight(leaving > 0 ? (end - ms) / leaving : 1);
  return { name, phase, weight };
}

function clipFor(action: ScriptAction, motion: PlayerPosition): CharacterClip | undefined {
  switch (action.kind) {
    case "substitution": case "dribble": case "half_time": case "full_time": return;
    case "goal_return": return "distribute";
    case "save": return motion.diveSide > 0 ? "dive_right" : motion.diveSide < 0 ? "dive_left" : "catch";
    case "tackle": return motion.speed >= 3.5 ? "slide_tackle" : "tackle";
    case "foul": return "foul_committed";
    case "injury": return "fall";
    case "red_card": case "yellow_card": return "miss";
    default: return action.kind;
  }
}

export function characterAnimation(motion: PlayerPosition, ms: number, action?: ScriptAction, override?: Layer, previous?: PlayerPosition) {
  const { speed, facing, distance, strideOffset, lateralSpeed, backwardSpeed, targetFacing } = motion;
  const lateral = speed > 0 ? Math.max(-1, Math.min(1, lateralSpeed / speed)) : 0;
  const relative = backwardSpeed > 0 ? Math.PI - Math.asin(lateral)
    : targetFacing === null ? Math.asin(lateral) : targetFacing - facing;
  const direction = facing + relative;
  const phase = ((distance / STRIDE + strideOffset) % 1 + 1) % 1;
  const fast = paces.findIndex(([at]) => at > speed);
  const [low, first] = paces[fast < 0 ? paces.length - 1 : Math.max(0, fast - 1)]!;
  const [high, second] = paces[fast < 0 ? paces.length - 1 : fast]!;
  const weight = high === low ? 0 : smoothWeight((speed - low) / (high - low));
  const layers: Layer[] = [{ name: first, phase, weight: 1 - weight }, { name: second, phase, weight }];
  const moving = smoothWeight(speed / 1.0);
  const back = smoothWeight((-Math.cos(relative) - 0.2) / 0.65);
  const side = smoothWeight((Math.abs(Math.sin(relative)) - 0.25) / 0.65);
  const directional = moving * Math.max(back, side);
  for (const layer of layers) layer.weight *= 1 - directional;
  layers.push({ name: "backward_run", phase, weight: directional * back },
    { name: "sidestep", phase, weight: directional * (1 - back) });
  if (previous && moving > 0) {
    const speedChange = speed - previous.speed;
    const turn = Math.abs(Math.atan2(Math.sin(facing - previous.facing), Math.cos(facing - previous.facing)));
    const turning = smoothWeight((turn - 0.12) / 0.28);
    const change = smoothWeight(Math.abs(speedChange) / 0.6);
    const transition = 0.45 * moving * Math.max(turning, change);
    for (const layer of layers) layer.weight *= 1 - transition;
    const name = turning > change ? "turn" : speedChange > 0 ? "accelerate" : "decelerate";
    layers.push({ name, phase, weight: transition });
  }
  if (action?.kind === "dribble") {
    for (const layer of layers) layer.weight *= 1 - moving * 0.7;
    layers.push({ name: "dribble", phase, weight: moving * 0.7 });
  }
  const name = action && clipFor(action, motion);
  const contact = name === "dive_left" || name === "dive_right" || action?.kind === "goal_return" ? 0.5 : undefined;
  const clipAction = action?.kind === "goal_return"
    ? { ...action, duration: Math.min(action.duration, (action.windupMs ?? 0) + 400) } : action;
  const active = override ?? (clipAction && name ? actionLayer(clipAction, name, ms, contact) : undefined);
  const ready = !active && motion.goalkeeper && motion.threatened ? 0.45 * (1 - moving) : 0;
  const actionWeight = active?.weight ?? ready;
  for (const layer of layers) layer.weight *= 1 - actionWeight;
  if (active) layers.push(active);
  if (ready) layers.push({ name: "keeper_ready", phase, weight: ready });
  return {
    layers: layers.filter((layer) => layer.weight > 0),
    gait: moving * (1 - (active?.weight ?? 0)),
    step: { x: motion.x, y: motion.y, facing, direction, speed, distance, offset: strideOffset },
  };
}

export type CharacterAnimation = ReturnType<typeof characterAnimation>;

const samplers = new Map<CharacterClip, { bone: BoneName; position: boolean; sample: LinearInterpolant | QuaternionLinearInterpolant }[]>();
for (const [name, clip] of Object.entries(characterClips)) {
  samplers.set(name as CharacterClip, clip.tracks.map((track) => {
    const quaternion = track instanceof QuaternionKeyframeTrack;
    return {
      bone: track.name.split(".")[0] as BoneName, position: !quaternion,
      sample: quaternion ? new QuaternionLinearInterpolant(track.times, track.values, 4)
        : new LinearInterpolant(track.times, track.values, 3),
    };
  }));
}

const rotation = new Quaternion();
const translation = new Vector3();

export function applyCharacterAnimation(
  bones: Bones, body: BodyParams, animation: CharacterAnimation, planted: FootPlants = {},
): FootPlants {
  resetBones(bones);
  applyBody(bones, body);
  bones.root.position.set(0, 0, 0);
  let applied = 0;
  for (const { name, phase, weight } of animation.layers) {
    if (weight <= 0) continue;
    applied += weight;
    for (const { bone, position, sample } of samplers.get(name)!) {
      const values = sample.evaluate(phase * characterClips[name].duration);
      if (position) bones[bone].position.addScaledVector(translation.fromArray(values), weight);
      else bones[bone].quaternion.slerp(rotation.fromArray(values), weight / applied);
    }
  }

  const { gait, step } = animation;
  // Kalça alçalınca destek adımının iki ucu da iskeletin erişiminde kalır.
  bones.pelvis.position.y -= 0.19 * gait;
  bones.root.updateWorldMatrix(true, true);
  const next: FootPlants = {};
  if (gait > 0) {
    for (const side of LEG_SIDES) {
      const { target, plant } = footTarget(step, side, planted[side]);
      bones.root.parent?.parent?.localToWorld(target);
      solveLeg(bones, side, target, Math.PI / 2 - (plant?.facing ?? step.facing), gait);
      if (plant) next[side] = plant;
    }
    bones.root.updateMatrixWorld(true);
  }
  const floor = bones.root.parent?.matrixWorld.elements[13] ?? 0;
  const correction = floor - groundHeight(bones);
  if (correction > 0) {
    bones.root.position.y += correction;
    bones.root.updateMatrixWorld(true);
  }
  return next;
}

export function neutralAnimation(name: CharacterClip, phase: number): CharacterAnimation {
  return { layers: [{ name, phase, weight: 1 }], gait: 0,
    step: { x: 0, y: 0, facing: Math.PI / 2, direction: Math.PI / 2, speed: 0, distance: 0, offset: 0 } };
}

// Önizleme sayfasının eski poz girişini iskeletin klip eklemlerine bağlar.
export function applyPreviewPose(bones: Bones, pose: FigurePose) {
  for (const [bone, key] of Object.entries(clipJoints)) {
    const angle = key === "headTilt" ? pose.head : pose[key];
    bones[bone as keyof typeof clipJoints].rotation.x = angle !== undefined && Number.isFinite(angle) ? angle : 0;
  }
}
