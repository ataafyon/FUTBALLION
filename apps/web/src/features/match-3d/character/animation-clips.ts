import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack } from "three";
import { clips, kick, neutral, poseFor, type Pose } from "./animation-keyframes";
import { IDLE_ELBOW, type BoneName } from "./dims";

type Position = readonly [number, number, number];
type Frame = readonly [number, Partial<Pose>, Position?, number?, number?];

export const clipJoints = {
  spine: "torsoLean", neck: "headTilt", upperarm_l: "shoulderL", upperarm_r: "shoulderR",
  forearm_l: "elbowL", forearm_r: "elbowR", thigh_l: "hipL", thigh_r: "hipR",
  calf_l: "kneeL", calf_r: "kneeR",
} as const satisfies Partial<Record<BoneName, keyof Pose>>;

function makeClip(name: string, duration: number, frames: readonly Frame[]) {
  const times = frames.map(([phase]) => phase * duration);
  const euler = new Euler();
  const rotation = new Quaternion();
  const tracks = Object.entries(clipJoints).map(([bone, joint]) => new QuaternionKeyframeTrack(
    `${bone}.quaternion`, times, frames.flatMap(([, pose]) => {
      const angle = pose[joint] ?? neutral[joint];
      return rotation.setFromEuler(euler.set(joint.startsWith("hip") ? -angle : angle, 0, 0)).toArray();
    }),
  ));
  tracks.push(new QuaternionKeyframeTrack("root.quaternion", times, frames.flatMap(([, , , roll, pitch]) =>
    rotation.setFromEuler(euler.set(pitch ?? 0, 0, roll ?? 0)).toArray())));
  return new AnimationClip(name, duration, [
    ...tracks, new VectorKeyframeTrack("root.position", times, frames.flatMap(([, , position]) => position ?? [0, 0, 0])),
  ]);
}

const poseClip = (name: string, duration: number, pose: Partial<Pose>, position?: Position) =>
  makeClip(name, duration, [[0, {}], [0.5, pose, position], [1, {}]]);

function gait(name: string, duration: number, stride: number, lean: number, arm: number) {
  const phases = [0, 0.25, 0.5, 0.75, 1];
  return makeClip(name, duration, phases.map((phase) => {
    const swing = Math.cos(phase * 2 * Math.PI);
    return [phase, {
      hipL: swing * stride, hipR: -swing * stride, kneeL: 0.2, kneeR: 0.2,
      shoulderL: -swing * arm, shoulderR: swing * arm, elbowL: arm, elbowR: arm, torsoLean: lean,
    }];
  }));
}

const authored = Object.fromEntries(Object.entries(clips).map(([name, { frames }]) => {
  const end = frames.at(-1)!;
  const complete = end[0] === 1 ? frames : [...frames, [1, end[1]] as const];
  return [name, makeClip(name, 1, complete)];
})) as Record<keyof typeof clips, AnimationClip>;

function dive(name: string, side: number) {
  return makeClip(name, 0.92, [
    [0, {}],
    [0.22, { kneeL: 0.82, kneeR: 0.82, hipL: 0.38, hipR: 0.38 }, [0, -0.07, 0]],
    [0.5, { shoulderL: -2.05, shoulderR: -2.05, elbowL: -0.13, elbowR: -0.13 }, [side * 0.25, 0.57, 0.1], -side * 1.3],
    [0.78, { shoulderL: 1.8, shoulderR: 1.8, kneeR: 0.5 }, [side * 0.29, 0.54, 0.14], -side * 1.47],
    [1, {}],
  ]);
}

const raised = { shoulderL: 2.6, shoulderR: 2.6, elbowL: 0.6, elbowR: 0.6 };
const crouch = { hipL: 0.42, hipR: 0.42, kneeL: 0.84, kneeR: 0.84, torsoLean: 0.24 };
const headFrames: Frame[] = clips.header.frames.map(([phase, pose]) =>
  [phase, pose, [0, phase === 0.49 ? 0.42 : phase === 0.38 ? 0.28 : 0, 0], 0, phase === 0.49 ? 0.09 : 0]);

export const characterClips = {
  ...authored,
  idle: makeClip("idle", 1.6, [[0, { elbowL: IDLE_ELBOW, elbowR: IDLE_ELBOW }],
    [0.5, { torsoLean: 0.025, elbowL: IDLE_ELBOW, elbowR: IDLE_ELBOW }],
    [1, { elbowL: IDLE_ELBOW, elbowR: IDLE_ELBOW }]]),
  walk: gait("walk", 1.05, 0.35, 0.04, 0.28),
  jog: gait("jog", 0.78, 0.52, 0.12, 0.54),
  run: gait("run", 0.62, 0.65, 0.21, 0.75),
  sprint: gait("sprint", 0.48, 0.78, 0.31, 0.94),
  backward_run: gait("backward_run", 0.76, -0.48, -0.12, -0.42),
  sidestep: gait("sidestep", 0.72, 0.12, 0.13, 0.36),
  turn: poseClip("turn", 0.45, { torsoLean: 0.12, headTilt: -0.22, kneeL: 0.5 }),
  accelerate: gait("accelerate", 0.55, 0.57, 0.39, 0.82),
  decelerate: gait("decelerate", 0.64, 0.44, -0.18, 0.64),
  jump: poseClip("jump", 0.62, { ...raised, kneeL: 0.56, kneeR: 0.7 }, [0, 0.48, 0]),
  land: poseClip("land", 0.34, crouch, [0, -0.05, 0]),
  dribble: gait("dribble", 0.65, 0.46, 0.26, 0.57),
  power_shot: makeClip("power_shot", 0.94, kick(0.48, 1.25, 0.29).frames),
  cross: makeClip("cross", 0.88, kick(0.54, 0.84, -0.31).frames),
  header: makeClip("header", 0.78, headFrames),
  receive: poseClip("receive", 0.55, { ...crouch, shoulderL: 0.7, shoulderR: 0.7 }),
  control: poseClip("control", 0.63, { hipR: 0.55, kneeR: 0.43, torsoLean: 0.14 }),
  tackle: makeClip("tackle", 0.65, [
    [0, {}], [0.24, { hipR: -0.36, kneeR: 0.65, kneeL: 0.25 }],
    [0.46, { hipR: 0.64, kneeL: 0.42, kneeR: 0.1, shoulderL: 0.5, torsoLean: 0.18 }],
    [0.72, { hipR: 0.7, kneeL: 0.5, kneeR: 0.3 }], [1, {}],
  ]),
  slide_tackle: makeClip("slide_tackle", 0.92, [
    [0, {}], [0.24, crouch, [0, -0.08, 0]],
    [0.46, { hipR: 1.6, hipL: 1.1, kneeL: 1.55, shoulderL: -0.54, torsoLean: -0.4 }, [0, -0.28, 0.17], 0.22],
    [0.72, { hipR: 1.5, hipL: 1, kneeL: 1.46, torsoLean: -0.36 }, [0, -0.25, 0.23], 0.19], [1, {}],
  ]),
  throw_in: poseClip("throw_in", 0.85, { ...raised, elbowL: 1.2, elbowR: 1.2, torsoLean: -0.2 }),
  keeper_ready: makeClip("keeper_ready", 0.9, [
    [0, { ...crouch, shoulderL: 0.44, shoulderR: 0.44 }, [0, -0.047, 0]],
    [1, { ...crouch, shoulderL: 0.44, shoulderR: 0.44 }, [0, -0.047, 0]],
  ]),
  catch: makeClip("catch", 0.74, [
    [0, crouch], [0.43, { shoulderL: -1.55, shoulderR: -1.55, elbowL: -0.32, elbowR: -0.32 }],
    [0.72, { shoulderL: -0.84, shoulderR: -0.84, elbowL: -1.32, elbowR: -1.32 }], [1, {}],
  ]),
  dive_left: dive("dive_left", 1),
  dive_right: dive("dive_right", -1),
  high_save: poseClip("high_save", 0.74, { ...raised, elbowR: 0.12, elbowL: 0.12 }, [0, 0.35, 0.12]),
  low_save: poseClip("low_save", 0.66, { ...crouch, shoulderL: 0.85, shoulderR: 0.85 }, [0, -0.14, 0.13]),
  punch: poseClip("punch", 0.7, { shoulderR: 2.95, shoulderL: 1.22, elbowR: 0.1 }, [0, 0.28, 0]),
  goal_kick: makeClip("goal_kick", 0.95, kick(0.54, 1.07, -0.26).frames),
  distribute: poseClip("distribute", 0.72, { shoulderR: 2.68, elbowR: 0.24, torsoLean: 0.32 }),
  handshake: poseClip("handshake", 0.8, { shoulderR: 0.9, elbowR: 0.8, torsoLean: 0.12 }),
  team_celebration: poseClip("team_celebration", 1.1, { shoulderL: 1.58, shoulderR: 2.66, elbowL: 1.08 }),
  fall: makeClip("fall", 0.8, [[0, {}], [0.45, crouch], [1, poseFor("foul", 1, 0), [0, 0.31, -0.18], 1.25]]),
  get_up: makeClip("get_up", 0.9, [[0, poseFor("foul", 1, 0), [0, 0.31, -0.18], 1.25], [0.5, crouch], [1, {}]]),
  whistle: poseClip("whistle", 0.55, { shoulderR: -1.12, elbowR: -1.42 }),
  yellow_card: poseClip("yellow_card", 0.78, { shoulderR: 2.85, elbowR: 0.2 }),
  red_card: poseClip("red_card", 0.91, { shoulderR: 3, elbowR: 0.1, torsoLean: 0.14 }),
  offside: poseClip("offside", 0.88, { shoulderR: 2.74, elbowR: 0.1, shoulderL: 0.4 }),
} satisfies Record<string, AnimationClip>;

export type CharacterClip = keyof typeof characterClips;
