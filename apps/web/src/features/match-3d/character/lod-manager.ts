import { Frustum, Matrix4, Sphere, Vector3, type Camera } from "three";
import type { Lod } from "./base-mesh";
import { H } from "./dims";

const bands = [{ distance: 28, pixels: 68 }, { distance: 65, pixels: 28 }];
const hysteresis = 0.12;

export function selectCharacterLod(distance: number, pixels: number, previous?: Lod): Lod {
  for (const [level, band] of bands.entries()) {
    const margin = previous === undefined ? 0 : previous <= level ? hysteresis : -hysteresis;
    if (distance <= band.distance * (1 + margin) && pixels >= band.pixels * (1 - margin)) return level as Lod;
  }
  return 2;
}

export function shouldAnimateCharacter(visible: boolean, lod: Lod, frame: number, slot: number, refresh = false): boolean {
  return visible && (refresh || (frame + slot) % (1 << lod) === 0);
}

export class CharacterLODManager {
  private readonly frustum = new Frustum();
  private readonly viewProjection = new Matrix4();
  // Uzanma, sıçrama ve kayma pozları için nötr gövdeden daha geniş sınır.
  private readonly bounds = new Sphere(new Vector3(), H * 0.95);
  private readonly eye = new Vector3();
  private pixelScale = 0;
  private perspective = true;

  beginFrame(camera: Camera, height: number) {
    camera.updateMatrixWorld();
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.viewProjection);
    this.pixelScale = height * camera.projectionMatrix.elements[5]! * H / 2;
    this.perspective = camera.projectionMatrix.elements[15] === 0;
  }

  sample(worldPosition: Vector3, previous?: Lod) {
    this.bounds.center.copy(worldPosition);
    this.bounds.center.y += H / 2;
    const distance = this.eye.distanceTo(this.bounds.center);
    const e = this.viewProjection.elements;
    const { x, y, z } = this.bounds.center;
    const depth = this.perspective ? e[3]! * x + e[7]! * y + e[11]! * z + e[15]! : 1;
    const pixels = this.pixelScale / Math.max(0.01, depth);
    return { visible: this.frustum.intersectsSphere(this.bounds), distance, lod: selectCharacterLod(distance, pixels, previous) };
  }
}
