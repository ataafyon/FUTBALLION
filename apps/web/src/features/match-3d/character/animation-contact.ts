import { Vector3 } from "three";
import { applyCharacterAnimation, type CharacterAnimation } from "./animation-controller";
import type { BodyParams } from "./config";
import { ANKLE_Y, A_POSE_ANGLE, BIND, BOOT_CENTER_Y, BOOT_CENTER_Z, DIM, HAND_CENTER_OFFSET } from "./dims";
import { createRig } from "./rig";

const BOOT_TIP = [0, BOOT_CENTER_Y - ANKLE_Y, BOOT_CENTER_Z + DIM.footLength / 2] as const;
const HEAD_CENTER = [0, DIM.headCenterY - BIND.head[1], 0] as const;
let probe: ReturnType<typeof createRig> | undefined;

export function animationContact(part: "foot" | "head" | "hands", body: BodyParams, animation: CharacterAnimation) {
  const { bones } = probe ??= createRig();
  applyCharacterAnimation(bones, body, { ...animation, gait: 0 });
  const forward = new Vector3(0, 0, 1);
  if (part === "hands") {
    const reach = HAND_CENTER_OFFSET;
    const side = Math.sin(A_POSE_ANGLE) * reach;
    const down = -Math.cos(A_POSE_ANGLE) * reach;
    const left = bones.hand_l.localToWorld(new Vector3(side, down, 0));
    const right = bones.hand_r.localToWorld(new Vector3(-side, down, 0));
    return { point: left.lerp(right, 0.5), forward };
  }
  if (part === "foot") {
    return {
      point: new Vector3(...BOOT_TIP).applyMatrix4(bones.foot_r.matrixWorld),
      forward: forward.transformDirection(bones.foot_r.matrixWorld),
    };
  }
  // Elipsoidin yatay ileri yöndeki yüzey noktası.
  const matrix = bones.head.matrixWorld;
  const radii = new Vector3(DIM.headWidth / 2, DIM.headHeight / 2, DIM.headWidth * 0.46);
  const elements = matrix.elements;
  const surface = new Vector3(elements[2], elements[6], elements[10]).multiply(radii).normalize().multiply(radii);
  return { point: surface.add(new Vector3(...HEAD_CENTER)).applyMatrix4(matrix), forward };
}
