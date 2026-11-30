// BaseCharacterMesh: yüzsüz vinil figürün tek ana ağı (docs/KARAKTER.md §1–2, §10).
// Bütün geometri kodla üretilir. Parçalar bağlama pozunda (A-poz) dünya koordinatında kurulur,
// birleştirilir ve normaller pürüzsüzleştirilir. Her köşe bir bölge etiketi taşır (K-2 forma boyaması için).
import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, CylinderGeometry, LatheGeometry, Quaternion,
  SphereGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { BIND, DIM, REGION, type BoneName, type Region } from "./dims";

export type Lod = 0 | 1 | 2;

/** Bölüm sayıları: LOD 0 / 1 / 2 aynı üreteçle, farklı sıklıkla (üçgen bütçesi docs/KARAKTER.md §9). */
const DETAIL: Record<Lod, { radial: number; rings: number; cap: number; length: number }> = {
  // Çift bölüm sayısı: sol ve sağ birebir simetrik kalır.
  0: { radial: 14, rings: 10, cap: 4, length: 4 },
  1: { radial: 10, rings: 6, cap: 2, length: 3 },
  2: { radial: 6, rings: 4, cap: 1, length: 2 },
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
function tag(geometry: BufferGeometry, region: Region | Split): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = g.getAttribute("position");
  const data = new Float32Array(pos.count);
  const p = new Vector3();
  for (let i = 0; i + 2 < pos.count; i += 3) {
    let value: number;
    if (typeof region === "string") {
      value = REGION[region];
    } else {
      const m = [0, 1, 2].map((k) => region.metric(p.fromBufferAttribute(pos, i + k)));
      value = REGION[(Math.min(...m) + Math.max(...m)) / 2 < region.split ? region.below : region.above];
    }
    data[i] = data[i + 1] = data[i + 2] = value;
  }
  g.setAttribute("region", new BufferAttribute(data, 1));
  return g;
}

/** a→b arasında, yarıçapı r olan kapsül. `split`: üzerinde bölge sınırı var, ara halka gerekir. */
function capsule(a: Vector3, b: Vector3, r: number, lod: Lod, split = false): BufferGeometry {
  const { radial, cap } = DETAIL[lod];
  const segments = split ? DETAIL[lod].length : 1;
  const dir = b.clone().sub(a);
  const length = dir.length();
  // Boyuna ara halkalar: forma/kol, şort/bacak ve çorap sınırları bir halka çizgisine denk gelsin.
  const g = new CapsuleGeometry(r, Math.max(0.001, length), cap, radial, segments);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

function ellipsoid(center: Vector3, rx: number, ry: number, rz: number, lod: Lod): BufferGeometry {
  const { radial, rings } = DETAIL[lod];
  const g = new SphereGeometry(1, radial, rings);
  g.scale(rx, ry, rz);
  g.translate(center.x, center.y, center.z);
  return g;
}

function torso(lod: Lod): BufferGeometry {
  const { radial } = DETAIL[lod];
  const bottom = DIM.hipY - 0.06;
  const top = DIM.neckY + 0.01;
  // Konik gövde: kalçada geniş, belde hafif dar, göğüste dolgun, omuzda yuvarlak kapanış.
  const profile: [number, number][] = [
    [0.0, bottom - 0.02], [0.17, bottom], [0.235, bottom + 0.06], [0.225, bottom + 0.2], [0.245, bottom + 0.38],
    [0.27, bottom + 0.52], [0.25, top - 0.09], [0.18, top - 0.035], [0.09, top - 0.005], [0.0, top],
  ];
  const steps = lod === 2 ? profile.filter((_, i) => i % 2 === 0 || i === profile.length - 1) : profile;
  const g = new LatheGeometry(steps.map(([r, y]) => new Vector2(r, y)), radial);
  g.scale(1, 1, 0.62); // önden arkaya basık
  return g;
}

function parts(lod: Lod): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  const kneeY = (side: "l" | "r") => BIND[`calf_${side}`][1];

  // Kafa: büyük, pürüzsüz, hafif küresel; yüzde detay yok.
  list.push(tag(ellipsoid(new Vector3(0, DIM.headCenterY, 0), DIM.headWidth / 2, DIM.headHeight / 2, DIM.headWidth * 0.46, lod), "head"));
  // Kısa boyun (LOD 2'de uzaktan görünmez, bütçe için atlanır)
  if (lod < 2) {
    const neck = new CylinderGeometry(0.068, 0.078, 0.14, DETAIL[lod].radial, 1, true);
    neck.translate(0, DIM.neckY, 0);
    list.push(tag(neck, "head"));
  }

  // Gövde: alt kısmı şort.
  const byY = (p: Vector3) => p.y;
  list.push(tag(torso(lod), { metric: byY, split: DIM.hipY + 0.05, below: "shorts", above: "torso" }));

  for (const side of ["l", "r"] as const) {
    const shoulder = v(`upperarm_${side}`);
    const elbow = v(`forearm_${side}`);
    const wrist = v(`hand_${side}`);
    // Yuvarlak omuz (forma); LOD 2'de gövde profili omzu zaten yuvarlatır.
    if (lod < 2) list.push(tag(ellipsoid(shoulder, DIM.armRadius * 1.3, DIM.armRadius * 1.2, DIM.armRadius * 1.25, lod), "torso"));
    // Üst kol: üst yarısı kısa kollu forma, alt yarısı çıplak kol.
    const sleeveEnd = shoulder.clone().lerp(elbow, 0.5);
    const alongArm = elbow.clone().sub(shoulder).normalize();
    list.push(tag(capsule(shoulder, elbow, DIM.armRadius, lod, true), {
      metric: (p) => p.clone().sub(shoulder).dot(alongArm), split: shoulder.distanceTo(sleeveEnd), below: "torso", above: "arm",
    }));
    list.push(tag(capsule(elbow, wrist, DIM.armRadius * 0.93, lod), "arm"));
    // Parmaksız yuvarlak el
    const dir = wrist.clone().sub(elbow).normalize();
    list.push(tag(ellipsoid(wrist.clone().addScaledVector(dir, DIM.handRadius * 0.55), DIM.handRadius, DIM.handRadius * 1.05, DIM.handRadius * 0.82, lod), "hand"));

    const hip = v(`thigh_${side}`);
    const knee = v(`calf_${side}`);
    const ankle = v(`foot_${side}`);
    // Uyluk: üst kısmı şort, altı çıplak bacak. Tepesi gövdenin içinde kalsın, formanın dışına taşmasın.
    const thighTop = hip.clone().setY(DIM.hipY - 0.06);
    list.push(tag(capsule(thighTop, knee, DIM.legRadius, lod, true), { metric: byY, split: DIM.hipY - 0.17, below: "leg", above: "shorts" }));
    // Baldır: diz bölgesi çıplak, altı diz boyu çorap.
    // Kapsülün alt ucu krampona gömülür ama zeminin altına inmez.
    const shin = new Vector3(ankle.x, DIM.legRadius * 0.9 + 0.005, ankle.z);
    list.push(tag(capsule(knee, shin, DIM.legRadius * 0.9, lod, true), { metric: byY, split: kneeY(side) - 0.05, below: "sock", above: "leg" }));
    // Sade krampon: tabanı zeminde.
    const boot = ellipsoid(new Vector3(hip.x, 0.062, DIM.footLength * 0.2), DIM.footWidth / 2, 0.062, DIM.footLength / 2, lod);
    list.push(tag(boot, "boot"));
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
  welded.computeVertexNormals();
  welded.computeBoundingBox();
  welded.computeBoundingSphere();
  return welded;
}

export function triangleCount(geometry: BufferGeometry): number {
  return (geometry.index ? geometry.index.count : geometry.getAttribute("position").count) / 3;
}
