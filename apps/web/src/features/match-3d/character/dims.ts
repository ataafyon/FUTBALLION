// Karakter ölçüleri — kaynak: docs/KARAKTER.md §2 (H = toplam boy). Oyunda H = 1.80 m.
// Figür +Z yönüne bakar, Y yukarı, pivot zeminde iki ayağın arasında.

export const H = 1.8;

/** Kılavuzdaki oranlar (H'nin katı). */
export const RATIO = {
  headHeight: 0.28,
  headWidth: 0.28,
  torso: 0.36,
  legs: 0.36,
  shoulderWidth: 0.36,
  armDiameter: 0.10,
  legDiameter: 0.12,
  handWidth: 0.1,
  footLength: 0.17,
  footWidth: 0.125,
} as const;

/** Metre cinsinden ölçüler. */
export const DIM = {
  headHeight: RATIO.headHeight * H,
  headWidth: RATIO.headWidth * H,
  headCenterY: H - (RATIO.headHeight * H) / 2,
  hipY: RATIO.legs * H,
  neckY: H - RATIO.headHeight * H,
  shoulderWidth: RATIO.shoulderWidth * H,
  armRadius: (RATIO.armDiameter * H) / 2,
  legRadius: (RATIO.legDiameter * H) / 2,
  handRadius: (RATIO.handWidth * H) / 2,
  footLength: RATIO.footLength * H,
  footWidth: RATIO.footWidth * H,
} as const;

/** Bölge etiketleri (köşe başına `region` özniteliği). K-2 forma boyamasında kullanılır. */
export const REGION = {
  head: 0,
  torso: 1,
  arm: 2,
  hand: 3,
  shorts: 4,
  leg: 5,
  sock: 6,
  boot: 7,
  sleeve: 8,
  shortLeg: 9,
} as const;
export type Region = keyof typeof REGION;
export const REGION_COUNT = Object.keys(REGION).length;

/** Bağlama (A-poz) kemik konumları, dünya koordinatında. Sol = +X (figürün solu). */
export type BoneName =
  | "root" | "pelvis" | "spine" | "chest" | "neck" | "head"
  | "clavicle_l" | "upperarm_l" | "forearm_l" | "hand_l"
  | "clavicle_r" | "upperarm_r" | "forearm_r" | "hand_r"
  | "thigh_l" | "calf_l" | "foot_l" | "toe_l"
  | "thigh_r" | "calf_r" | "foot_r" | "toe_r";

export const BONE_NAMES: readonly BoneName[] = [
  "root", "pelvis", "spine", "chest", "neck", "head",
  "clavicle_l", "upperarm_l", "forearm_l", "hand_l",
  "clavicle_r", "upperarm_r", "forearm_r", "hand_r",
  "thigh_l", "calf_l", "foot_l", "toe_l",
  "thigh_r", "calf_r", "foot_r", "toe_r",
];

export const BONE_PARENT: Record<BoneName, BoneName | null> = {
  root: null, pelvis: "root", spine: "pelvis", chest: "spine", neck: "chest", head: "neck",
  clavicle_l: "chest", upperarm_l: "clavicle_l", forearm_l: "upperarm_l", hand_l: "forearm_l",
  clavicle_r: "chest", upperarm_r: "clavicle_r", forearm_r: "upperarm_r", hand_r: "forearm_r",
  thigh_l: "pelvis", calf_l: "thigh_l", foot_l: "calf_l", toe_l: "foot_l",
  thigh_r: "pelvis", calf_r: "thigh_r", foot_r: "calf_r", toe_r: "foot_r",
};

type V3 = readonly [number, number, number];

const SHOULDER_X = DIM.shoulderWidth / 2 - DIM.armRadius;
const SHOULDER_Y = DIM.neckY - 0.078;
const HIP_X = 0.143;
/** A-poz: kollar dikeyden bu açıyla dışa açık. */
export const A_POSE_ANGLE = (13 * Math.PI) / 180;
export const UPPER_ARM = 0.195;
export const FOREARM = 0.17;
export const THIGH = 0.29;
export const CALF = 0.29;
export const ANKLE_Y = DIM.hipY - THIGH - CALF;
export const BOOT_TIP_Y = 0.046;
export const BOOT_CENTER_Y = 0.074;
export const BOOT_CENTER_Z = DIM.footLength * 0.25;
export const HAND_CENTER_OFFSET = DIM.handRadius * 0.55;
export const IDLE_ELBOW = -0.13;
export const SHORT_HEM_Y = DIM.hipY - 0.115;
export const SOCK_TOP_Y = DIM.hipY - 0.229;
export const CUFF_DISTANCE = 0.128;

const armPoint = (side: 1 | -1, length: number): V3 => [
  side * (SHOULDER_X + Math.sin(A_POSE_ANGLE) * length),
  SHOULDER_Y - Math.cos(A_POSE_ANGLE) * length,
  0,
];

export const BIND: Record<BoneName, V3> = {
  root: [0, 0, 0],
  pelvis: [0, DIM.hipY, 0],
  spine: [0, DIM.hipY + 0.12, 0],
  chest: [0, DIM.hipY + 0.36, 0],
  neck: [0, DIM.neckY - 0.03, 0],
  head: [0, DIM.neckY + 0.02, 0],
  clavicle_l: [0.07, SHOULDER_Y, 0],
  upperarm_l: [SHOULDER_X, SHOULDER_Y, 0],
  forearm_l: armPoint(1, UPPER_ARM),
  hand_l: armPoint(1, UPPER_ARM + FOREARM),
  clavicle_r: [-0.07, SHOULDER_Y, 0],
  upperarm_r: [-SHOULDER_X, SHOULDER_Y, 0],
  forearm_r: armPoint(-1, UPPER_ARM),
  hand_r: armPoint(-1, UPPER_ARM + FOREARM),
  thigh_l: [HIP_X, DIM.hipY, 0],
  calf_l: [HIP_X, DIM.hipY - THIGH, 0],
  foot_l: [HIP_X, ANKLE_Y, 0],
  toe_l: [HIP_X, 0.035, DIM.footLength * 0.55],
  thigh_r: [-HIP_X, DIM.hipY, 0],
  calf_r: [-HIP_X, DIM.hipY - THIGH, 0],
  foot_r: [-HIP_X, ANKLE_Y, 0],
  toe_r: [-HIP_X, 0.035, DIM.footLength * 0.55],
};
