// Uyarlayıcı: bugünkü animasyon sisteminin ürettiği `MechPose` açılarını yeni iskeletin kemiklerine uygular.
// Böylece maç bugünkü animasyonlarla çalışmaya devam eder; asıl animasyon sistemi K-3 (#354)'te.
// Açılar, eski figürdeki gibi X ekseni etrafında (figür +Z'ye bakar).
// Ayrıca top teması için ayak ve kafa noktalarını iskeletten hesaplar (staging.ts kullanır).
import { Matrix4, Quaternion, Vector3 } from "three";
import type { MechPose } from "../figure/model";
import type { BodyParams } from "./config";
import { applyBody, resetBones } from "./customize";
import { ANKLE_Y, BIND, DIM, type BoneName } from "./dims";
import { createRig, type Bones } from "./rig";

const POSE_BONES: Record<keyof MechPose, BoneName> = {
  torsoLean: "spine",
  head: "neck",
  shoulderL: "upperarm_l",
  elbowL: "forearm_l",
  shoulderR: "upperarm_r",
  elbowR: "forearm_r",
  hipL: "thigh_l",
  kneeL: "calf_l",
  hipR: "thigh_r",
  kneeR: "calf_r",
};

export function applyPose(bones: Bones, pose: Readonly<Partial<MechPose>>): void {
  for (const key of Object.keys(POSE_BONES) as (keyof MechPose)[]) {
    const angle = pose[key];
    bones[POSE_BONES[key]].rotation.x = angle !== undefined && Number.isFinite(angle) ? angle : 0;
  }
}

/** Gövde + poz uygulanmış iskelet (yeni ağ üretmeden). */
export function poseRig(bones: Bones, body: BodyParams, pose: Readonly<Partial<MechPose>>): void {
  resetBones(bones);
  applyBody(bones, body);
  applyPose(bones, pose);
  bones.root.updateMatrixWorld(true);
}

// Temas hesabı için tek, paylaşılan iskelet (sahneye eklenmez).
let probe: Bones | undefined;
const local = new Vector3();
const world = new Vector3();
const direction = new Vector3();
const rotation = new Quaternion();
const matrix = new Matrix4();

/** Sağ kramponun ön ucunun ayak kemiğine göre yeri (bağlama pozunda). */
export const BOOT_TIP: readonly [number, number, number] = [0, 0.062 - ANKLE_Y, DIM.footLength * 0.2 + DIM.footLength / 2];
/** Kafa merkezinin kafa kemiğine göre yeri ve kafanın önden-arkaya yarıçapı. */
export const HEAD_CENTER: readonly [number, number, number] = [0, DIM.headCenterY - BIND.head[1], 0];
export const HEAD_DEPTH = DIM.headWidth * 0.46;

/**
 * Karakterin yerel uzayında (+Z ileri, +X figürün solu, Y yukarı) temas noktası ve o noktadaki ileri yön.
 * foot: sağ kramponun ucu; head: alnın önü.
 */
export function contactPoint(part: "foot" | "head", body: BodyParams, pose: Readonly<Partial<MechPose>>) {
  probe ??= createRig().bones;
  poseRig(probe, body, pose);
  if (part === "head") {
    // Kafa vuruşunda top alına yataya yakın gelir: kafa merkezinden yatay ileri, kafa yüzeyinde.
    world.set(...HEAD_CENTER).applyMatrix4(probe.head.matrixWorld);
    const depth = HEAD_DEPTH * body.headSize * body.height;
    return { point: new Vector3(world.x, world.y, world.z + depth), forward: new Vector3(0, 0, 1) };
  }
  matrix.copy(probe.foot_r.matrixWorld);
  world.copy(local.set(...BOOT_TIP)).applyMatrix4(matrix);
  matrix.decompose(direction, rotation, local);
  direction.set(0, 0, 1).applyQuaternion(rotation).normalize();
  return { point: world.clone(), forward: direction.clone() };
}
