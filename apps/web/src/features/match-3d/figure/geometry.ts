import { CircleGeometry, LatheGeometry, Matrix4, SphereGeometry, Vector2, Vector3 } from "three";
import type { Shape } from "./model";

const limb = [
  [0, -0.5], [0.25, -0.47], [0.32, -0.39], [0.35, -0.2], [0.42, 0.05],
  [0.48, 0.24], [0.5, 0.33], [0.45, 0.42], [0.3, 0.48], [0, 0.5],
];
const body = [
  [0, -0.5], [0.3, -0.48], [0.375, -0.39], [0.37, -0.23], [0.4, -0.06],
  [0.46, 0.17], [0.5, 0.32], [0.47, 0.39], [0.35, 0.45], [0.19, 0.49], [0, 0.5],
];

const hem = [
  [0, -0.5], [0.32, -0.5], [0.39, -0.49], [0.4, -0.39], [0.42, -0.2],
  [0.49, 0.23], [0.5, 0.33], [0.46, 0.42], [0.28, 0.48], [0, 0.5],
];
const head = [
  [0, -0.5], [0.25, -0.46], [0.38, -0.34], [0.45, -0.19], [0.5, 0],
  [0.49, 0.25], [0.43, 0.39], [0.28, 0.47], [0, 0.5],
];
const profiles = { limb, body, hem, head };

export const shadowGeometry = new CircleGeometry(0.39, 6).rotateX(-Math.PI / 2);
const cache = new Map<string, ReturnType<typeof buildGeometry>>();

function buildGeometry(shape: Shape, low: boolean) {
  const radial = low ? 6 : 16;
  if (shape === "oval" || shape === "boot") {
    const geometry = new SphereGeometry(0.5, radial, low ? 4 : 10);
    if (shape === "boot") {
      const { position, normal } = geometry.attributes;
      const direction = new Vector3();
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const width = 1 + position.getZ(i) * 0.35;
        direction.set(normal.getX(i) / width, normal.getY(i), normal.getZ(i) - normal.getX(i) * x * 0.35 / width).normalize();
        normal.setXYZ(i, direction.x, direction.y, direction.z);
        position.setX(i, x * width);
      }
    }
    return geometry;
  }
  if (shape === "limb" || shape === "body" || shape === "hem" || shape === "head") {
    const profile = profiles[shape];
    const points = profile.filter((_, i) => !low || i % 2 === 0 && (shape !== "limb" || i !== 4) || i === profile.length - 1)
      .map(([radius, y]) => new Vector2(radius, y));
    const geometry = new LatheGeometry(points, radial);
    if (shape === "body") {
      // Ön ve arka yazılar için silindirin birleşim çizgisi yanda kalsın.
      geometry.rotateY(Math.PI / 2);
      const { position, uv } = geometry.attributes;
      // Doku dikeyde gövdenin gerçek yüksekliğini izler.
      for (let i = 0; i < position.count; i++) uv.setY(i, position.getY(i) + 0.5);
      geometry.applyMatrix4(new Matrix4().makeShear(0, 0, 0, 0.22, 0, 0));
    }
    return geometry;
  }

  const cuts = { close: [1.78, 0.34], medium: [2.02, 0.48], bald: [1.05, 0.14], full: [2.12, 0.39] };
  const [cut, slope] = cuts[shape];
  const geometry = new SphereGeometry(0.5, radial, low ? 3 : 8, 0, Math.PI * 2, 0, cut);
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const azimuth = uv.getX(i) * Math.PI * 2;
    const angle = (1 - uv.getY(i)) * (cut - slope * Math.sin(azimuth));
    const x = -Math.cos(azimuth) * Math.sin(angle);
    const y = Math.cos(angle);
    const z = Math.sin(azimuth) * Math.sin(angle);
    normal.setXYZ(i, x, y, z);
    position.setXYZ(i, x * 0.5, y * 0.5, z * 0.5);
  }
  return geometry;
}

export function figureGeometry(shape: Shape, low: boolean) {
  const key = `${shape}:${low}`;
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = buildGeometry(shape, low);
    cache.set(key, geometry);
  }
  return geometry;
}
