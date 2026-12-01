import { Matrix4, Quaternion, Vector3 } from "three";
import { ANKLE_Y, BIND, CALF, DIM, THIGH } from "./dims";
import type { Bones } from "./rig";

export const STRIDE = 1.4;
export const STANCE = 0.5;
export const LEG_SIDES = ["l", "r"] as const;
type Leg = typeof LEG_SIDES[number];

export interface FootPlant {
  step: number;
  facing: number;
  x: number;
  z: number;
}

export type FootPlants = Partial<Record<Leg, FootPlant>>;

export interface StepFrame {
  distance: number;
  offset: number;
  direction: number;
  speed: number;
  facing: number;
  x: number;
  y: number;
}

export function footTarget(frame: StepFrame, side: Leg, previous?: FootPlant) {
  const cycle = frame.distance / STRIDE + frame.offset + (side === "r" ? 0.5 : 0);
  const step = Math.floor(cycle);
  const phase = cycle - step;
  const contact = phase < STANCE;
  const swing = (phase - STANCE) / (1 - STANCE);
  const ease = swing * swing * (3 - 2 * swing);
  const travel = STRIDE * (contact ? STANCE / 2 - phase : -STANCE / 2 + STANCE * ease);
  const sideOffset = BIND[`foot_${side}`][0];
  const x = frame.x + Math.cos(frame.direction) * travel + Math.sin(frame.facing) * sideOffset;
  const z = frame.y + Math.sin(frame.direction) * travel - Math.cos(frame.facing) * sideOffset;
  const plant = contact ? (previous?.step === step ? previous : { step, x, z, facing: frame.facing }) : undefined;
  const height = contact ? 0 : Math.sin(Math.PI * swing) ** 2 * (0.09 + Math.min(frame.speed, 8) * 0.018);
  return { target: new Vector3(plant?.x ?? x, ANKLE_Y + height, plant?.z ?? z), plant };
}

const DOWN = new Vector3(0, -1, 0);
const FORWARD = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);
const basis = new Matrix4();

/** İki kemik çözümü. Uyluğun bağlama ölçeği her eksende farklı olabilir. */
export function solveLeg(bones: Bones, side: Leg, target: Vector3, yaw: number, weight: number) {
  const thigh = bones[`thigh_${side}`];
  const calf = bones[`calf_${side}`];
  const foot = bones[`foot_${side}`];
  const ray = bones.pelvis.worldToLocal(target.clone()).sub(thigh.position);
  const distance = Math.max(0.001, ray.length());
  const axis = ray.multiplyScalar(1 / distance);
  const front = FORWARD.clone().addScaledVector(axis, -axis.z);
  if (front.lengthSq() < 1e-6) front.copy(UP).addScaledVector(axis, -axis.y);
  front.normalize();

  const { y: sy, z: sz } = thigh.scale;
  const length = Math.min(distance, (THIGH + CALF) * sy - 0.0001);
  let min = 0;
  let max = Math.PI / 2;
  for (let i = 0; i < 16; i++) {
    const bend = (min + max) / 2;
    const reach = ((length * Math.cos(bend) / sy) - THIGH) ** 2 + (length * Math.sin(bend) / sz) ** 2;
    if (reach > CALF ** 2) max = bend;
    else min = bend;
  }
  const bend = (min + max) / 2;
  const knee = axis.clone().multiplyScalar(Math.cos(bend)).addScaledVector(front, Math.sin(bend));
  const forward = front.multiplyScalar(Math.cos(bend)).addScaledVector(axis, -Math.sin(bend));
  const up = knee.negate();
  const hip = new Quaternion().setFromRotationMatrix(basis.makeBasis(up.clone().cross(forward), up, forward));
  const shin = new Quaternion().setFromUnitVectors(DOWN, new Vector3(
    0, THIGH - length * Math.cos(bend) / sy, -length * Math.sin(bend) / sz,
  ).normalize());
  thigh.quaternion.slerp(hip, weight);
  calf.quaternion.slerp(shin, weight);

  // Basılan kramponun tabanı yatay kalır.
  const rotation = bones.pelvis.getWorldQuaternion(new Quaternion()).multiply(thigh.quaternion).multiply(calf.quaternion);
  foot.quaternion.slerp(rotation.invert().multiply(new Quaternion().setFromAxisAngle(UP, yaw)), weight);
}

const position = new Vector3();

/** Kramponun elipsoid tabanı, diz ve el yüzeyi için görsel zemin sınırı. */
export function groundHeight(bones: Bones) {
  let lowest = Infinity;
  for (const side of LEG_SIDES) {
    const foot = bones[`foot_${side}`].matrixWorld;
    const row = foot.elements;
    position.set(0, 0.062 - ANKLE_Y, DIM.footLength * 0.2).applyMatrix4(foot);
    lowest = Math.min(lowest, position.y - Math.hypot(row[1] * DIM.footWidth / 2, row[5] * 0.062, row[9] * DIM.footLength / 2));
    for (const [bone, radius] of [[bones[`calf_${side}`], DIM.legRadius], [bones[`hand_${side}`], DIM.handRadius * 1.6]] as const) {
      const matrix = bone.matrixWorld.elements;
      lowest = Math.min(lowest, matrix[13] - radius * Math.hypot(matrix[1], matrix[5], matrix[9]));
    }
  }
  return lowest;
}
