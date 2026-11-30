// CharacterCustomization: gövde parametreleri kemik ölçeklemesiyle uygulanır; ağ yeniden üretilmez.
// Bir kemik ölçeklenince çocuğu ters ölçekle düzeltilir; böylece sadece istenen bölüm değişir.
import type { BodyParams } from "./config";
import { BIND, CALF, THIGH, type BoneName } from "./dims";
import type { Bones } from "./rig";

const SIDES = ["l", "r"] as const;

export function resetBones(bones: Bones): void {
  for (const name of Object.keys(bones) as BoneName[]) {
    bones[name].scale.set(1, 1, 1);
    bones[name].rotation.set(0, 0, 0);
  }
  bones.pelvis.position.y = BIND.pelvis[1];
}

export function applyBody(bones: Bones, body: BodyParams): void {
  const { height, torsoWidth, weight, shoulderWidth, torsoLength, armLength, legLength, headSize } = body;
  bones.root.scale.setScalar(height);

  // Bacak boyu: uyluk boyuna ölçeklenir (baldır da izler); ayak biçimi korunur, kalça yükselir ki ayak zeminde kalsın.
  for (const s of SIDES) {
    bones[`thigh_${s}`].scale.set(1 / (torsoWidth * weight), legLength, 1 / weight);
    bones[`foot_${s}`].scale.set(1, 1 / legLength, 1);
  }
  bones.pelvis.position.y = BIND.pelvis[1] + (legLength - 1) * (THIGH + CALF);

  // Gövde: genişlik ve kilo yanlara/önden-arkaya, gövde boyu dikeye.
  bones.pelvis.scale.set(torsoWidth * weight, 1, weight);
  bones.spine.scale.set(1, torsoLength, 1);
  // Göğüs omuz genişliğini taşır; çocuklar (boyun, köprücük) ters ölçekle düzelir.
  bones.chest.scale.set(shoulderWidth / (torsoWidth * weight), 1, 1);
  // Göğsün dünya ölçeği (omuz, gövde boyu, kilo); boyun bunu tersler, kafa tabana döner.
  bones.neck.scale.set(1 / shoulderWidth, 1 / torsoLength, 1 / weight);
  bones.head.scale.setScalar(headSize);
  for (const s of SIDES) {
    bones[`clavicle_${s}`].scale.set(1 / shoulderWidth, 1 / torsoLength, 1 / weight);
    bones[`upperarm_${s}`].scale.setScalar(armLength);
    bones[`hand_${s}`].scale.setScalar(1 / armLength);
  }
}
