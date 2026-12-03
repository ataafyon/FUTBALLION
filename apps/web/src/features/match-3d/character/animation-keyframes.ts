import type { ActionKind } from "@futballion/match-script";

/** L-05 eklem açıları, radyan cinsinden. */
export interface Pose {
  hipL: number;
  kneeL: number;
  hipR: number;
  kneeR: number;
  shoulderL: number;
  elbowL: number;
  shoulderR: number;
  elbowR: number;
  torsoLean: number;
  headTilt: number;
}

export type AnimationKind = ActionKind | "idle" | "walk" | "run" | "foul_committed" | "show_card";

export const neutral: Pose = {
  hipL: 0, kneeL: 0.08, hipR: 0, kneeR: 0.08,
  shoulderL: 0, elbowL: 0.18, shoulderR: 0, elbowR: 0.18,
  torsoLean: 0, headTilt: 0,
};

type Frame = readonly [progress: number, angles: Partial<Pose>];
interface Clip {
  frames: readonly Frame[];
  impact?: number;
}

function unit(value: number): number {
  return Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value));
}

export function blendPose(a: Pose, b: Pose, w: number): Pose {
  const weight = unit(w);
  if (weight === 0) return { ...a };
  if (weight === 1) return { ...b };
  const mix = (from: number, to: number) => from + (to - from) * weight;
  return {
    hipL: mix(a.hipL, b.hipL), kneeL: mix(a.kneeL, b.kneeL),
    hipR: mix(a.hipR, b.hipR), kneeR: mix(a.kneeR, b.kneeR),
    shoulderL: mix(a.shoulderL, b.shoulderL), elbowL: mix(a.elbowL, b.elbowL),
    shoulderR: mix(a.shoulderR, b.shoulderR), elbowR: mix(a.elbowR, b.elbowR),
    torsoLean: mix(a.torsoLean, b.torsoLean), headTilt: mix(a.headTilt, b.headTilt),
  };
}

function contactClip(impact: Frame, before: readonly Frame[], after: readonly Frame[]): Clip {
  return { impact: impact[0], frames: [...before, impact, ...after] };
}

export function kick(at: number, power: number, lean: number): Clip {
  return contactClip(
    [at, { hipL: -0.16, kneeL: 0.24, hipR: power, kneeR: 0.08,
      shoulderL: 0.4 * power, shoulderR: -0.55 * power, torsoLean: lean }],
    [[0, {}], [at * 0.65, { hipL: -0.12, kneeL: 0.25, hipR: -0.6 * power,
      kneeR: 1.1 * power, shoulderL: -0.35 * power, torsoLean: -0.18 * power }]],
    [[at + (1 - at) * 0.42, { hipR: 1.2 * power, kneeR: 0.42,
      shoulderR: -0.45 * power, torsoLean: lean + 0.12 }], [1, {}]],
  );
}

const still: Clip = { frames: [[0, {}]] };
const shot = kick(0.48, 1.1, 0.25);
const longBall = kick(0.54, 0.95, -0.23);
const penalty = kick(0.52, 1.03, 0.22);

const grounded = {
  hipL: 0.35, kneeL: 0.32, hipR: 0.2, kneeR: 0.2,
  shoulderL: 0.6, elbowL: 0.45, shoulderR: 0.85, elbowR: 0.3,
  torsoLean: -1.48, headTilt: 0.25,
};
const fall: Clip = { frames: [
  [0, {}],
  [0.25, { hipL: 0.78, kneeL: 0.9, kneeR: 0.65, shoulderL: 1.2, shoulderR: 1.05, torsoLean: -0.45 }],
  [0.68, grounded],
] };

const armsUp = { shoulderL: 2.8, shoulderR: 2.8, elbowL: 0.28, elbowR: 0.28, headTilt: -0.18 };
const armsRaised: Clip = { frames: [[0, {}], [0.35, armsUp], [0.82, armsUp], [1, {}]] };
const kneeSlide: Clip = { frames: [
  [0, {}], [0.23, { ...armsUp, kneeL: 0.45, hipR: 0.5, kneeR: 0.65, torsoLean: 0.15 }],
  [0.48, { ...armsUp, kneeL: 1.62, kneeR: 1.65, torsoLean: -0.32 }],
  [0.78, { ...armsUp, kneeL: 1.62, kneeR: 1.65, torsoLean: -0.18 }],
  [1, {}],
] };
const showCard = { shoulderR: 2.95, elbowR: 0.1, headTilt: -0.08 };
const receiveCard: Clip = { frames: [[0, {}], [0.34, { headTilt: 0.22 }], [1, {}]] };
const disappointed: Clip = { frames: [
  [0, {}], [0.4, { shoulderL: 1.6, shoulderR: 1.6, elbowL: 1.5, elbowR: 1.5, headTilt: 0.32 }], [1, {}],
] };

export const clips: Record<Exclude<AnimationKind, "walk" | "run" | "dribble" | "substitution">, Clip> = {
  idle: still,
  kickoff: kick(0.38, 0.47, 0.08),
  pass: kick(0.42, 0.66, 0.14),
  long_ball: longBall,
  goal_return: still,
  corner: longBall,
  free_kick: kick(0.5, 1, 0.06),
  shot,
  penalty,
  penalty_missed: disappointed,
  header: contactClip(
    [0.49, { kneeL: 0.28, kneeR: 0.43, shoulderL: 0.9, shoulderR: 0.9, torsoLean: 0.32, headTilt: 0.4 }],
    [[0, {}], [0.22, { hipL: 0.55, hipR: 0.55, kneeL: 1, kneeR: 1, torsoLean: 0.25 }],
      [0.38, { shoulderL: 1.28, shoulderR: 1.28, torsoLean: -0.3, headTilt: -0.28 }]],
    [[0.75, { hipL: 0.45, hipR: 0.45, kneeL: 0.82, kneeR: 0.82, torsoLean: 0.23 }], [1, {}]],
  ),
  save: contactClip(
    [0.43, { hipL: -0.25, hipR: -0.2, shoulderL: 2.75, shoulderR: 2.9,
      elbowL: 0.12, elbowR: 0.12, torsoLean: 0.75, headTilt: -0.32 }],
    [[0, {}], [0.2, { hipL: 0.5, hipR: 0.5, kneeL: 0.95, kneeR: 0.95, torsoLean: 0.28 }]],
    [[0.68, { hipL: 0.62, kneeL: 1.05, kneeR: 0.7, shoulderL: 1.8, shoulderR: 1.9,
      elbowL: 0.95, elbowR: 0.95, torsoLean: 1.22 }], [1, {}]],
  ),
  tackle: contactClip(
    [0.46, { hipL: 0.9, kneeL: 1.2, hipR: 1.35, kneeR: 0.06,
      shoulderL: 0.54, shoulderR: -0.6, torsoLean: -0.72 }],
    [[0, {}], [0.24, { hipL: 0.6, hipR: 0.46, kneeL: 0.86, kneeR: 0.65, torsoLean: -0.21 }]],
    [[0.72, { hipL: 0.87, kneeL: 1.05, hipR: 1.15, kneeR: 0.13, torsoLean: -0.6 }], [1, {}]],
  ),
  interception: contactClip(
    [0.4, { hipL: 0.52, kneeL: 0.34, kneeR: 0.31, shoulderR: 0.4, torsoLean: 0.18 }],
    [[0, {}]],
    [[1, {}]],
  ),
  foul_committed: { frames: [[0, {}], [0.42, { hipR: 0.62, kneeL: 0.4, shoulderL: 0.65, torsoLean: 0.48 }], [1, {}]] },
  foul: fall,
  injury: fall,
  goal: armsRaised,
  celebration: kneeSlide,
  yellow_card: receiveCard,
  red_card: receiveCard,
  show_card: { frames: [[0, {}], [0.33, showCard], [0.78, showCard], [1, {}]] },
  miss: disappointed,
  offside: { frames: [[0, {}], [0.4, { shoulderL: 1.15, shoulderR: 1.15, elbowL: 1.05, elbowR: 1.05 }], [1, {}]] },
  half_time: still,
  extra_time: still,
  shootout_start: still,
  shootout_kick: still,
  shootout_result: still,
  full_time: still,
};

function sample(clip: Clip, progress: number): Pose {
  let from: Frame = [0, {}];
  for (const to of clip.frames) {
    if (progress === to[0]) return { ...neutral, ...to[1] };
    if (progress < to[0]) {
      const t = (progress - from[0]) / (to[0] - from[0]);
      return blendPose({ ...neutral, ...from[1] }, { ...neutral, ...to[1] }, t * t * (3 - 2 * t));
    }
    from = to;
  }
  return { ...neutral, ...from[1] };
}

function gait(progress: number, speed: number, stride: number, lift: number, lean: number): Pose {
  if (speed === 0) return { ...neutral };
  const phase = 2 * Math.PI * (progress % 1);
  const swing = Math.sin(phase);
  return {
    hipL: stride * speed * swing,
    hipR: -stride * speed * swing,
    kneeL: neutral.kneeL + lift * speed * Math.max(0, -swing),
    kneeR: neutral.kneeR + lift * speed * Math.max(0, swing),
    shoulderL: -stride * 0.75 * speed * swing,
    shoulderR: stride * 0.75 * speed * swing,
    elbowL: neutral.elbowL + lift * 0.65 * speed,
    elbowR: neutral.elbowR + lift * 0.65 * speed,
    torsoLean: lean * speed,
    headTilt: 0.04 * speed * Math.cos(2 * phase),
  };
}

/** İlerleme (0..1) bir hareketi veya bir adım döngüsünü kapsar. Hız 0..1 aralığındadır.
 * Faulde hedefe foul, faulü yapan oyuncuya foul_committed, hakeme show_card uygulanır.
 * Zıplama ve diz kaymasında figürün konumunu sahne, eklem açılarını bu fonksiyon hesaplar.
 */
export function poseFor(kind: AnimationKind, progress: number, speed: number): Pose {
  const p = unit(progress);
  const pace = unit(speed);
  switch (kind) {
    case "walk":
    case "substitution":
      return gait(p, pace, 0.45, 0.62, 0.09);
    case "run":
      return gait(p, pace, 0.98, 1.18, 0.32);
    case "dribble":
      return gait(p, pace, 0.68, 0.94, 0.26);
    default:
      return sample(clips[kind], p);
  }
}

/** Top temasının sabit ilerleme değeri. Sürekli top sürme ve temassız hareketlerde null. */
export function impactAt(kind: AnimationKind): number | null {
  switch (kind) {
    case "walk":
    case "run":
    case "dribble":
    case "substitution":
      return null;
    default:
      return clips[kind].impact ?? null;
  }
}

export function smoothWeight(value: number): number {
  const p = unit(value);
  return p * p * (3 - 2 * p);
}

export function locomotionPose(distance: number, speed: number, offset = 0, lateralSpeed = 0, backwardSpeed = 0): Pose {
  const cycle = distance / 2.65 + offset;
  const walk = gait(cycle, unit(speed / 1.8), 0.45, 0.62, 0.09);
  const jog = gait(cycle, 1, 0.7, 0.92, 0.18);
  const sprint = gait(cycle, 1, 0.98, 1.18, 0.32);
  const pace = blendPose(blendPose(walk, jog, smoothWeight((speed - 1.6) / 2)),
    sprint, smoothWeight((speed - 4.3) / 2.8));
  const shuffle = Math.min(1, Math.abs(lateralSpeed) / 2.5);
  const sideways = blendPose(pace, {
    ...pace, hipL: pace.hipL * 0.35, hipR: pace.hipR * 0.35,
    kneeL: pace.kneeL + 0.12, kneeR: pace.kneeR + 0.12,
    shoulderL: 0.6, shoulderR: 0.6, elbowL: 0.9, elbowR: 0.9,
    torsoLean: 0.16,
  }, shuffle);
  if (backwardSpeed <= 0) return sideways;
  const backward = gait(offset - distance / 2.65, unit(speed / 1.8), 0.45, 0.62, -0.09);
  return blendPose(sideways, backward, smoothWeight(backwardSpeed / 1.2));
}

export function headerLift(msFromImpact: number): number {
  const half = msFromImpact < 0 ? 210 : 270;
  return 0.42 * smoothWeight(1 - Math.abs(msFromImpact) / half);
}

export function keeperPose(progress: number, side: number, caught: boolean): Pose {
  const dive = poseFor("save", progress, 0);
  const reach = smoothWeight(progress / 0.43) * (1 - smoothWeight((progress - 0.56) / 0.44));
  const catchWeight = caught ? smoothWeight((progress - 0.43) / 0.32) : 0;
  const directed = {
    ...dive,
    shoulderL: dive.shoulderL - 0.52 * reach * Math.max(0, side),
    shoulderR: dive.shoulderR - 0.52 * reach * Math.max(0, -side),
    hipL: dive.hipL + 0.26 * reach * Math.max(0, side),
    hipR: dive.hipR + 0.26 * reach * Math.max(0, -side),
  };
  return blendPose(directed, {
    ...neutral, torsoLean: 0.22, shoulderL: 1.16, shoulderR: 1.16, elbowL: 1.34, elbowR: 1.34,
  }, catchWeight);
}
