// CharacterRig: THREE.Skeleton + deri ağırlıkları (docs/KARAKTER.md §7).
// Bağlama pozu A-poz. Ağırlıklar kodla: köşenin bölgesine uygun kemik parçalarına uzaklık + yumuşak geçiş,
// köşe başına en çok 4 kemik, toplamı 1.
import { Bone, BufferAttribute, Skeleton, Vector3, type BufferGeometry } from "three";
import { BIND, BONE_NAMES, BONE_PARENT, REGION, type BoneName } from "./dims";

export type Bones = Record<BoneName, Bone>;

export function createRig(): { bones: Bones; skeleton: Skeleton; root: Bone } {
  const bones = {} as Bones;
  for (const name of BONE_NAMES) {
    const bone = new Bone();
    bone.name = name;
    bones[name] = bone;
  }
  for (const name of BONE_NAMES) {
    const parent = BONE_PARENT[name];
    const [x, y, z] = BIND[name];
    if (parent) {
      const [px, py, pz] = BIND[parent];
      bones[name].position.set(x - px, y - py, z - pz);
      bones[parent].add(bones[name]);
    } else {
      bones[name].position.set(x, y, z);
    }
  }
  const list = BONE_NAMES.map((name) => bones[name]);
  bones.root.updateMatrixWorld(true);
  return { bones, skeleton: new Skeleton(list), root: bones.root };
}

/** Her kemiğin etkilediği doğru parçası (bağlama pozunda): başlangıç → bitiş. */
const SEGMENT_END: Partial<Record<BoneName, readonly [number, number, number]>> = {};
const childOf = (name: BoneName) => BONE_NAMES.find((other) => BONE_PARENT[other] === name);
function segment(name: BoneName): [Vector3, Vector3] {
  const start = new Vector3(...BIND[name]);
  const custom = SEGMENT_END[name];
  if (custom) return [start, new Vector3(...custom)];
  const extend: Partial<Record<BoneName, Vector3>> = {
    head: new Vector3(0, 0.4, 0),
    toe_l: new Vector3(0, 0, 0.1),
    toe_r: new Vector3(0, 0, 0.1),
  };
  if (extend[name]) return [start, start.clone().add(extend[name]!)];
  if (name === "hand_l" || name === "hand_r") {
    const forearm = new Vector3(...BIND[name === "hand_l" ? "forearm_l" : "forearm_r"]);
    return [start, start.clone().add(start.clone().sub(forearm).normalize().multiplyScalar(0.1))];
  }
  // Omurga zincirinde ve uzuvlarda ilk çocuk (ör. thigh → calf).
  const preferred: Partial<Record<BoneName, BoneName>> = { chest: "neck", pelvis: "spine" };
  const child = preferred[name] ?? childOf(name);
  return [start, child ? new Vector3(...BIND[child]) : start.clone()];
}
const SEGMENTS = Object.fromEntries(BONE_NAMES.map((name) => [name, segment(name)])) as Record<BoneName, [Vector3, Vector3]>;

function distanceToSegment(p: Vector3, [a, b]: [Vector3, Vector3]): number {
  const ab = b.clone().sub(a);
  const t = ab.lengthSq() === 0 ? 0 : Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}

/** Bölgeye göre köşeyi etkileyebilecek kemikler (yan, köşenin X işaretinden). */
function candidates(region: number, side: "l" | "r"): BoneName[] {
  switch (region) {
    case REGION.head: return ["head", "neck"];
    case REGION.torso: return ["pelvis", "spine", "chest", "neck", `clavicle_${side}`, `upperarm_${side}`];
    case REGION.sleeve: case REGION.arm: case REGION.hand:
      return [`upperarm_${side}`, `forearm_${side}`, `hand_${side}`];
    case REGION.shorts: return ["pelvis", "spine", "thigh_l", "thigh_r"];
    case REGION.shortLeg: case REGION.leg: case REGION.sock:
      return [`thigh_${side}`, `calf_${side}`, `foot_${side}`];
    case REGION.boot: return [`foot_${side}`, `toe_${side}`];
    default: return ["pelvis"];
  }
}

/** Ağırlık düşüşü: yakın kemik baskın, eklem çevresinde iki kemik karışır. */
const FALLOFF = 4;

export function computeSkinWeights(geometry: BufferGeometry): void {
  const pos = geometry.getAttribute("position");
  const region = geometry.getAttribute("region");
  const indices = new Uint16Array(pos.count * 4);
  const weights = new Float32Array(pos.count * 4);
  const p = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const names = region.getX(i) === REGION.head && p.y >= BIND.head[1] - 0.02 ? ["head" as const] : candidates(region.getX(i), p.x >= 0 ? "l" : "r");
    const scored = names
      .map((name) => ({ index: BONE_NAMES.indexOf(name), w: 1 / (distanceToSegment(p, SEGMENTS[name]) ** FALLOFF + 1e-7) }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 4);
    // Çok küçük katkıları at; toplam 1 olsun.
    const kept = scored.filter((s, k) => k === 0 || s.w > scored[0]!.w * 0.02);
    const total = kept.reduce((sum, s) => sum + s.w, 0);
    kept.forEach((s, k) => {
      indices[i * 4 + k] = s.index;
      weights[i * 4 + k] = s.w / total;
    });
  }
  geometry.setAttribute("skinIndex", new BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new BufferAttribute(weights, 4));
}
