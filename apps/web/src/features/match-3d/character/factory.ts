// CharacterFactory: yapılandırmadan karakter üretir. Geometri LOD başına bir kez üretilir ve paylaşılır;
// her karakterin yalnızca kendi iskeleti vardır. Malzeme forma renklerine göre paylaşılır.
import { SkinnedMesh, type BufferGeometry } from "three";
import { buildBaseGeometry, type Lod } from "./base-mesh";
import type { CharacterConfiguration } from "./config";
import { applyBody } from "./customize";
import { characterMaterial, type CharacterColors } from "./materials";
import { computeSkinWeights, createRig, type Bones } from "./rig";

const geometries = new Map<Lod, BufferGeometry>();

export function characterGeometry(lod: Lod): BufferGeometry {
  let geometry = geometries.get(lod);
  if (!geometry) {
    geometry = buildBaseGeometry(lod);
    computeSkinWeights(geometry);
    geometries.set(lod, geometry);
  }
  return geometry;
}

/** Hakem ve kaleci renkleri rolden gelir; diğerleri formadan. */
export function colorsFor(config: CharacterConfiguration, theme: { charcoal: string; silver: string }): CharacterColors {
  const { kit, role, body } = config;
  const referee = role === "referee" || role === "assistantReferee";
  return {
    body: body.bodyColor,
    shirt: referee ? theme.charcoal : kit.primary,
    shorts: referee ? theme.charcoal : kit.secondary,
    socks: referee ? theme.charcoal : kit.primary,
    boots: theme.charcoal,
    hands: role === "goalkeeper" ? theme.silver : undefined,
  };
}

export interface Character {
  mesh: SkinnedMesh;
  bones: Bones;
}

export function createCharacter(config: CharacterConfiguration, lod: Lod, colors: CharacterColors): Character {
  const { bones, skeleton, root } = createRig();
  const mesh = new SkinnedMesh(characterGeometry(lod), characterMaterial(colors));
  mesh.name = `karakter-${config.id}`;
  mesh.add(root);
  // Bağlama nötr iskeletle yapılır; gövde ölçüleri sonra kemiklere uygulanır.
  mesh.bind(skeleton);
  applyBody(bones, config.body);
  // Kemik hareketiyle sınır kutusu değişir; ekran dışı kesme K-4'te (#355) LOD yöneticisiyle gelecek.
  mesh.frustumCulled = false;
  return { mesh, bones };
}

/** Paylaşılan geometrileri bırakır (sadece testler ve sayfa kapanışı için). */
export function disposeCharacterGeometries(): void {
  for (const geometry of geometries.values()) geometry.dispose();
  geometries.clear();
}
