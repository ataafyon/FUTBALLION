// BaseCharacterMesh: yüzsüz vinil figürün tek ana ağı (docs/KARAKTER.md §1–2, §10).
// Bütün geometri kodla üretilir. Parçalar bağlama pozunda (A-poz) dünya koordinatında kurulur,
// birleştirilir ve normaller pürüzsüzleştirilir. Her köşe bir bölge etiketi taşır (K-2 forma boyaması için).
import {
  BufferAttribute, BufferGeometry, LatheGeometry, Quaternion,
  SphereGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { BIND, BOOT_CENTER_Y, BOOT_CENTER_Z, BOOT_TIP_Y, CUFF_DISTANCE, DIM, HAND_CENTER_OFFSET, REGION, SHORT_HEM_Y, SOCK_TOP_Y, type BoneName, type Region } from "./dims";

export type Lod = 0 | 1 | 2;

/** Bölüm sayıları: LOD 0 / 1 / 2 aynı üreteçle, farklı sıklıkla (üçgen bütçesi docs/KARAKTER.md §9). */
const DETAIL: Record<Lod, { radial: number; rings: number }> = {
  // Çift bölüm sayısı: sol ve sağ birebir simetrik kalır.
  0: { radial: 12, rings: 6 },
  1: { radial: 10, rings: 8 },
  2: { radial: 6, rings: 4 },
};

const v = (name: BoneName) => new Vector3(...BIND[name]);
const UP = new Vector3(0, 1, 0);

/** İki bölgeli parça: `metric` değeri `split`'in altındaysa `below`, değilse `above`. */
interface Split {
  metric: (p: Vector3) => number;
  split: number;
  below: Region;
  above: Region;
}

/**
 * Bir parçanın köşelerine bölge yazar; bir üçgenin üç köşesi hep aynı bölgeyi alır (bölge karışmaz).
 * İki bölgeli parçada ölçü, üçgenin en küçük ve en büyük köşe değerinin ortasıdır: halkalar arasındaki
 * dörtgenin iki üçgeni aynı sonucu verir, sınır düz bir halka çizgisi olur.
 */
function tag(geometry: BufferGeometry, region: Region | Split | ((value: number) => Region)): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = g.getAttribute("position");
  const data = new Float32Array(pos.count);
  const p = new Vector3();
  for (let i = 0; i + 2 < pos.count; i += 3) {
    let value: number;
    if (typeof region === "string") {
      value = REGION[region];
    } else if (typeof region === "function") {
      const uv = g.getAttribute("uv");
      const ys = [uv.getY(i), uv.getY(i + 1), uv.getY(i + 2)];
      value = REGION[region((Math.min(...ys) + Math.max(...ys)) / 2)];
    } else {
      const m = [0, 1, 2].map((k) => region.metric(p.fromBufferAttribute(pos, i + k)));
      value = REGION[(Math.min(...m) + Math.max(...m)) / 2 < region.split ? region.below : region.above];
    }
    data[i] = data[i + 1] = data[i + 2] = value;
  }
  g.setAttribute("region", new BufferAttribute(data, 1));
  return g;
}

type Profile = [radius: number, height: number][];

function surface(profile: Profile, lod: Lod, radial = DETAIL[lod].radial): LatheGeometry {
  return new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), radial);
}

// LatheGeometry UV: v koordinatı halka sırasını izler.
function ring(profile: Profile, height: number): number {
  return profile.findIndex(([, y]) => y === height) / (profile.length - 1);
}

function torso(lod: Lod): BufferGeometry {
  const top = DIM.neckY;
  const hip = DIM.hipY;
  const profile: Profile = [
    [0, hip - 0.052], [0.19, hip - 0.04], [0.238, hip + 0.015],
    [0.263, hip + 0.10], [0.266, hip + 0.132], [0.244, hip + 0.225],
    [0.269, hip + 0.40], [0.305, top - 0.135], [0.30, top - 0.082],
    [0.273, top - 0.038], [0.202, top - 0.004], [0.096, top + 0.026], [0, top + 0.027],
  ];
  const steps = lod === 2 ? profile.filter((_, i) => [0, 2, 4, 7, 10, 12].includes(i)) : profile;
  return surface(steps, lod, lod === 0 ? 16 : undefined).scale(1, 1, 0.74);
}

function arm(shoulder: Vector3, wrist: Vector3, lod: Lod): BufferGeometry {
  const axis = wrist.clone().sub(shoulder);
  const palm = axis.length() + HAND_CENTER_OFFSET * 0.65;
  const handStart = palm - 0.058;
  const r = DIM.armRadius;
  const profile: Profile = [
    [0, -palm - 0.071], [r * 0.48, -palm - 0.063], [r * 0.79, -palm - 0.047],
    [r * 0.99, -palm - 0.027], [DIM.handRadius, -palm],
    [r * 0.89, -handStart], [r * 0.96, -0.203], [r, -CUFF_DISTANCE],
    [r * 1.04, -CUFF_DISTANCE + 0.024], [r * 1.045, -0.048],
    [r, 0.008], [r * 0.69, 0.052], [0, 0.069],
  ];
  const steps = lod === 2 ? profile.filter((_, i) => [0, 4, 5, 7, 10, 12].includes(i)) : profile;
  const geometry = surface(steps, lod);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, axis.normalize().negate()));
  geometry.translate(shoulder.x, shoulder.y, shoulder.z);
  const cuff = ring(steps, -CUFF_DISTANCE);
  const hand = ring(steps, -handStart);
  return tag(geometry, (t) => t > cuff ? "sleeve" : t > hand ? "arm" : "hand");
}

function leg(x: number, lod: Lod): BufferGeometry {
  const r = DIM.legRadius;
  const profile: Profile = [
    [0, 0.043], [r * 0.79, 0.066], [r * 0.88, 0.126], [r * 0.93, 0.245],
    [r * 0.96, SOCK_TOP_Y], [r, SHORT_HEM_Y - 0.024],
    [r * 1.10, SHORT_HEM_Y], [r * 1.13, SHORT_HEM_Y + 0.043],
    [r * 1.12, DIM.hipY + 0.035], [0, DIM.hipY + 0.09],
  ];
  const steps = lod === 2 ? profile.filter((_, i) => [0, 2, 4, 6, 8, 9].includes(i)) : profile;
  const hem = ring(steps, SHORT_HEM_Y);
  const sock = ring(steps, SOCK_TOP_Y);
  return tag(surface(steps, lod).translate(x, 0, 0), (t) => t > hem ? "shortLeg" : t > sock ? "leg" : "sock");
}

function boot(x: number, lod: Lod): BufferGeometry {
  const profile: Profile = [
    [0, 0], [0.74, 0], [0.94, 0.015], [1, BOOT_TIP_Y],
    [0.91, BOOT_CENTER_Y], [0.72, 0.111], [0.42, 0.143], [0, 0.149],
  ];
  const steps = lod === 2 ? profile.filter((_, i) => [0, 3, 7].includes(i)) : profile;
  const geometry = surface(steps, lod);
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const normal = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    const aboveSole = Math.max(0, positions.getY(i) - BOOT_TIP_Y);
    positions.setZ(i, positions.getZ(i) - 38 * aboveSole ** 2);
    normal.fromBufferAttribute(normals, i);
    normal.y += 76 * aboveSole * normal.z;
    normal.normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return tag(geometry.scale(DIM.footWidth / 2, 1, DIM.footLength / 2).translate(x, 0, BOOT_CENTER_Z), "boot");
}

function parts(lod: Lod): BufferGeometry[] {
  const headR = DIM.headHeight / 2;
  const { radial, rings } = lod === 0 ? { radial: 52, rings: 32 } : DETAIL[lod];
  const head = new SphereGeometry(headR, radial, rings).translate(0, DIM.headCenterY, 0);
  const list = [
    tag(head, "head"),
    tag(torso(lod), { metric: (p) => p.y, split: DIM.hipY + 0.065, below: "shorts", above: "torso" }),
  ];
  for (const side of ["l", "r"] as const) {
    const x = BIND[`thigh_${side}`][0];
    list.push(arm(v(`upperarm_${side}`), v(`hand_${side}`), lod), leg(x, lod), boot(x, lod));
  }
  return list;
}

/** LOD'a göre birleşik, pürüzsüz normalli figür ağı (iskelet ağırlıkları rig.ts'te eklenir). */
export function buildBaseGeometry(lod: Lod): BufferGeometry {
  const pieces = parts(lod).map((g) => {
    // Birleştirme için öznitelik kümeleri aynı olmalı.
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv", "region"].includes(name)) g.deleteAttribute(name);
    return g;
  });
  const merged = mergeGeometries(pieces, false);
  if (!merged) throw new Error("Karakter ağı birleştirilemedi.");
  for (const g of pieces) g.dispose();
  const welded = mergeVertices(merged, 1e-5);
  merged.dispose();

  welded.computeBoundingBox();
  welded.computeBoundingSphere();
  return welded;
}

export function triangleCount(geometry: BufferGeometry): number {
  return (geometry.index ? geometry.index.count : geometry.getAttribute("position").count) / 3;
}
