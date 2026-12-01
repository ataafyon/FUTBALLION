import { describe, expect, it } from "vitest";
import { Vector3, type BufferGeometry, type MeshStandardMaterial } from "three";
import { buildBaseGeometry, triangleCount, type Lod } from "./base-mesh";
import { BODY_RANGE, bodyFor, characterConfigFor, clampBody, NEUTRAL_BODY } from "./config";
import { BIND, BONE_NAMES, DIM, H, RATIO, REGION, SHORT_HEM_Y, SOCK_TOP_Y, type Region } from "./dims";
import { characterGeometry, colorsFor, createCharacter } from "./factory";
import { regionPalette, ROUGHNESS } from "./materials";
import { animationContact } from "./animation-contact";
import { neutralAnimation } from "./animation-controller";
import { createRig } from "./rig";

const within = (actual: number, ratio: number, tolerance = 0.05) => {
  const target = ratio * H;
  expect(Math.abs(actual - target) / target, `${actual.toFixed(3)} ≈ ${target.toFixed(3)}`).toBeLessThanOrEqual(tolerance);
};

function regionPoints(geometry: BufferGeometry, region: Region, filter: (p: Vector3) => boolean = () => true): Vector3[] {
  const pos = geometry.getAttribute("position");
  const reg = geometry.getAttribute("region");
  const out: Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    if (reg.getX(i) !== REGION[region]) continue;
    const p = new Vector3().fromBufferAttribute(pos, i);
    if (filter(p)) out.push(p);
  }
  return out;
}
const extent = (points: Vector3[], axis: "x" | "y" | "z") =>
  Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));
function maxDistanceToAxis(points: Vector3[], a: Vector3, b: Vector3) {
  const ab = b.clone().sub(a);
  return Math.max(...points.map((p) => {
    const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
    return p.distanceTo(a.clone().addScaledVector(ab, t));
  }));
}
const bind = (name: keyof typeof BIND) => new Vector3(...BIND[name]);

describe("BaseCharacterMesh — ölçüler (LOD 0, H'ye göre ±%5)", () => {
  const g = buildBaseGeometry(0);

  it("toplam boy H, pivot zeminde iki ayağın arasında", () => {
    const box = g.boundingBox!;
    within(box.max.y - box.min.y, 1);
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-3);
    expect(Math.abs(box.max.x + box.min.x)).toBeLessThan(1e-3); // simetrik
  });

  it("kafa yüksekliği ve genişliği", () => {
    const head = regionPoints(g, "head");
    within(extent(head, "y"), RATIO.headHeight);
    within(extent(head, "x"), RATIO.headWidth);
    within(extent(head, "z"), RATIO.headHeight);
    within(DIM.neckY - DIM.hipY, 0.36);
    within(DIM.hipY, 0.36);
  });

  it("omuz genişliği", () => {
    const shoulders = regionPoints(g, "sleeve", (p) => Math.abs(p.y - BIND.upperarm_l[1]) < 0.035);
    within(extent(shoulders, "x"), RATIO.shoulderWidth);
  });

  it("kol ve bacak çapları", () => {
    const shoulder = bind("upperarm_l");
    const wrist = bind("hand_l");
    const axis = wrist.clone().sub(shoulder).normalize();
    const arm = regionPoints(g, "arm", (p) => {
      const along = p.clone().sub(shoulder).dot(axis);
      return p.x > 0 && along > 0.15 && along < 0.25;
    });
    within(2 * maxDistanceToAxis(arm, shoulder, wrist), RATIO.armDiameter);
    const leg = regionPoints(g, "leg", (p) => p.x > 0 && p.y < SHORT_HEM_Y - 0.01);
    within(2 * maxDistanceToAxis(leg, bind("thigh_l"), bind("foot_l")), RATIO.legDiameter);
  });

  it("el genişliği, ayak uzunluğu ve genişliği", () => {
    within(extent(regionPoints(g, "hand", (p) => p.x > 0), "x"), RATIO.handWidth, 0.15);
    const boot = regionPoints(g, "boot", (p) => p.x > 0);
    within(extent(boot, "z"), RATIO.footLength);
    within(extent(boot, "x"), RATIO.footWidth);
    expect(extent(boot, "x")).toBeGreaterThan(extent(regionPoints(g, "sock", (p) => p.x > 0), "x"));
  });

  it("Diz bölgesi şort paçası ile çorap arasında kalır", () => {
    const leg = regionPoints(g, "leg");
    expect(Math.max(...leg.map((p) => p.y))).toBeCloseTo(SHORT_HEM_Y, 5);
    expect(Math.min(...leg.map((p) => p.y))).toBeCloseTo(SOCK_TOP_Y, 5);
    expect(Math.max(...regionPoints(g, "sock").map((p) => p.y))).toBeCloseTo(SOCK_TOP_Y, 5);
  });

  it("her köşenin bölge etiketi var ve bütün bölgeler kullanılıyor", () => {
    const reg = g.getAttribute("region");
    const seen = new Set<number>();
    for (let i = 0; i < reg.count; i++) seen.add(reg.getX(i));
    expect([...seen].sort()).toEqual(Object.values(REGION).sort());
  });

  const positions = g.getAttribute("position");
  const regions = g.getAttribute("region");
  const index = g.index!;
  const pointKey = (p: Vector3) => p.toArray().map((value) => Math.round(value * 100_000)).join(",");

  it("komşu kafa yüzlerinin normalleri en fazla 8° ayrılır", () => {
    const edges = new Map<string, Vector3>();
    let maxAngle = 0;
    let neighbors = 0;
    for (let i = 0; i < index.count; i += 3) {
      const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (regions.getX(ids[0]!) !== REGION.head) continue;
      const [a, b, c] = ids.map((id) => new Vector3().fromBufferAttribute(positions, id)) as [Vector3, Vector3, Vector3];
      if (Math.min(a.y, b.y, c.y) < H * (1 - RATIO.headHeight) - 1e-5) continue;
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const keys = [a, b, c].map(pointKey);
      for (let edge = 0; edge < 3; edge++) {
        const key = [keys[edge], keys[(edge + 1) % 3]].sort().join(":");
        const previous = edges.get(key);
        if (previous) {
          neighbors++;
          maxAngle = Math.max(maxAngle, previous.angleTo(normal));
        } else edges.set(key, normal);
      }
    }
    expect(neighbors).toBeGreaterThan(4_000);
    expect(maxAngle * 180 / Math.PI).toBeLessThanOrEqual(8);
  });

  it.each([{ parts: ["sleeve", "arm", "hand"] }, { parts: ["shortLeg", "leg", "sock"] }] as const)(
    "$parts renk bölgeleri tek kesintisiz ağa aittir", ({ parts }) => {
      const selected = new Set<number>(parts.map((region) => REGION[region]));
      const graph = new Map<string, Set<string>>();
      for (let i = 0; i < index.count; i += 3) {
        const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
        if (!selected.has(regions.getX(ids[0]!))) continue;
        const points = ids.map((id) => new Vector3().fromBufferAttribute(positions, id));
        if (points[0]!.x <= 0) continue;
        const keys = points.map(pointKey);
        for (const key of keys) {
          const linked = graph.get(key) ?? new Set<string>();
          keys.forEach((next) => linked.add(next));
          graph.set(key, linked);
        }
      }
      expect(graph.size).toBeGreaterThan(0);
      const pending = [graph.keys().next().value!];
      while (pending.length) {
        const key = pending.pop()!;
        const linked = graph.get(key);
        if (!linked) continue;
        graph.delete(key);
        pending.push(...linked);
      }
      expect(graph.size).toBe(0);
    },
  );
});

describe("LOD üçgen bütçeleri", () => {
  const budget: Record<Lod, [number, number]> = { 0: [2000, 5000], 1: [1000, 2000], 2: [300, 600] };
  it.each([0, 1, 2] as const)("LOD %i bütçede", (lod) => {
    const count = triangleCount(buildBaseGeometry(lod));
    expect(count).toBeGreaterThanOrEqual(budget[lod][0]);
    expect(count).toBeLessThanOrEqual(budget[lod][1]);
  });
});

describe("CharacterRig", () => {
  it("bütün kemik adları var", () => {
    const { skeleton } = createRig();
    const names = skeleton.bones.map((b) => b.name);
    for (const name of ["root", "pelvis", "spine", "chest", "neck", "head", "clavicle_l", "clavicle_r", "upperarm_l", "upperarm_r",
      "forearm_l", "forearm_r", "hand_l", "hand_r", "thigh_l", "thigh_r", "calf_l", "calf_r", "foot_l", "foot_r", "toe_l", "toe_r"]) {
      expect(names).toContain(name);
    }
    expect(names).toHaveLength(BONE_NAMES.length);
  });

  it.each([0, 1, 2] as const)("LOD %i: her köşede ağırlık toplamı 1 ± 1e-4, en çok 4 kemik", (lod) => {
    const g = characterGeometry(lod);
    const w = g.getAttribute("skinWeight");
    for (let i = 0; i < w.count; i++) {
      const values = [w.getX(i), w.getY(i), w.getZ(i), w.getW(i)];
      expect(Math.abs(values.reduce((a, b) => a + b, 0) - 1)).toBeLessThanOrEqual(1e-4);
      expect(values.filter((x) => x > 0).length).toBeLessThanOrEqual(4);
    }
  });

  it("eklem çevresinde iki kemik karışır (diz yumuşak deforme olur)", () => {
    const g = characterGeometry(0);
    const pos = g.getAttribute("position");
    const idx = g.getAttribute("skinIndex");
    const w = g.getAttribute("skinWeight");
    const knee = bind("calf_l");
    let blended = 0;
    for (let i = 0; i < pos.count; i++) {
      if (new Vector3().fromBufferAttribute(pos, i).distanceTo(knee) > 0.13) continue;
      const bones = [idx.getX(i), idx.getY(i)].map((k) => BONE_NAMES[k]);
      if (bones.includes("thigh_l") && bones.includes("calf_l") && w.getY(i) > 0.15) blended++;
    }
    expect(blended).toBeGreaterThan(0);
  });
});

describe("CharacterConfiguration", () => {
  it("aynı oyuncu ve seed hep aynı sonucu verir; farklı seed farklı", () => {
    const a = characterConfigFor({ id: "oyuncu-7", number: 7 }, 3);
    expect(characterConfigFor({ id: "oyuncu-7", number: 7 }, 3)).toEqual(a);
    expect(characterConfigFor({ id: "oyuncu-7", number: 7 }, 4).body).not.toEqual(a.body);
  });

  it("gövde parametreleri ±%6 içinde; bozuk girdi sıkıştırılır", () => {
    for (const id of ["a", "b", "c", "d", "e", "f"]) {
      const body = bodyFor(id);
      for (const key of ["height", "torsoWidth", "weight", "shoulderWidth", "torsoLength", "armLength", "legLength", "headSize"] as const) {
        expect(Math.abs(body[key] - 1)).toBeLessThanOrEqual(BODY_RANGE + 1e-9);
      }
    }
    expect(clampBody({ height: 9, legLength: Number.NaN, bodyColor: "kırmızı" })).toMatchObject({
      height: 1 + BODY_RANGE, legLength: 1, bodyColor: NEUTRAL_BODY.bodyColor,
    });
  });
});

describe("CharacterMaterials ve fabrika", () => {
  it("bölge renkleri ve pürüzlülükler (metalik 0)", () => {
    const config = characterConfigFor({ id: "x", kit: { primary: "#112233", secondary: "#445566" } });
    const colors = colorsFor(config, { charcoal: "#0e0f14", silver: "#c9d1d9" });
    const palette = regionPalette(colors);
    expect(`#${palette.color[REGION.torso]!.getHexString()}`).toBe("#112233");
    expect(`#${palette.color[REGION.shorts]!.getHexString()}`).toBe("#445566");
    expect(palette.roughness[REGION.head]).toBe(ROUGHNESS.body);
    expect(palette.roughness[REGION.torso]).toBe(ROUGHNESS.cloth);
    expect(palette.roughness[REGION.boot]).toBe(ROUGHNESS.boot);
    const { mesh } = createCharacter(config, 2, colors);
    expect((mesh.material as MeshStandardMaterial).metalness).toBe(0);
  });

  it("geometri LOD başına paylaşılır, iskelet karaktere özel", () => {
    const theme = { charcoal: "#0e0f14", silver: "#c9d1d9" };
    const a = characterConfigFor({ id: "a" });
    const b = characterConfigFor({ id: "b" });
    const ca = createCharacter(a, 1, colorsFor(a, theme));
    const cb = createCharacter(b, 1, colorsFor(b, theme));
    expect(ca.mesh.geometry).toBe(cb.mesh.geometry);
    expect(ca.mesh.material).toBe(cb.mesh.material);
    expect(ca.mesh.skeleton).not.toBe(cb.mesh.skeleton);
  });
});

describe("Temas noktası", () => {
  const kick = neutralAnimation("shot", 0.48);

  it("kemik ölçeklemesi uygulanınca ayak temas noktası ölçeğe göre yer değiştirir", () => {
    const base = animationContact("foot", NEUTRAL_BODY, kick).point;
    const taller = animationContact("foot", { ...NEUTRAL_BODY, height: 1.05 }, kick).point;
    expect(taller.z).toBeCloseTo(base.z * 1.05, 6);
    expect(taller.y).toBeCloseTo(base.y * 1.05, 6);
    const longLegs = animationContact("foot", { ...NEUTRAL_BODY, legLength: 1.05 }, kick).point;
    expect(longLegs.z).toBeGreaterThan(base.z);
  });

  it("duruşta ayak ucu zeminde ve önde; kafa noktası baş hizasında", () => {
    const foot = animationContact("foot", NEUTRAL_BODY, neutralAnimation("idle", 0)).point;
    expect(foot.y).toBeGreaterThan(0);
    expect(foot.y).toBeLessThan(0.12);
    expect(foot.z).toBeGreaterThan(0.15);
    const head = animationContact("head", NEUTRAL_BODY, neutralAnimation("idle", 0)).point;
    within(head.y, 1 - RATIO.headHeight / 2, 0.05);
  });
});
