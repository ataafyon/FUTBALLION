// CharacterFactory: yapılandırmadan karakter üretir. Geometri LOD başına bir kez üretilir ve paylaşılır;
// her karakterin kendi iskeleti vardır. Maç grubu ortak atlas malzemesini sağlar.
import { MeshStandardMaterial, SkinnedMesh, type BufferGeometry } from "three";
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
    shirt: referee ? "#d7ff16" : role === "coach" ? theme.charcoal : role === "substitute" ? kit.secondary : kit.primary,
    shorts: referee || role === "coach" ? theme.charcoal : kit.secondary,
    socks: role === "coach" ? theme.charcoal : referee ? theme.charcoal : role === "goalkeeper" ? kit.primary : kit.secondary,
    boots: referee ? theme.charcoal : "#f4f4ef",
    hands: role === "goalkeeper" ? "#f8b361" : undefined,
  };
}

export interface Character {
  mesh: SkinnedMesh;
  bones: Bones;
}

export function createCharacter(config: CharacterConfiguration, lod: Lod, colors: CharacterColors | MeshStandardMaterial): Character {
  const { bones, skeleton, root } = createRig();
  const mesh = new SkinnedMesh(characterGeometry(lod), colors instanceof MeshStandardMaterial ? colors : characterMaterial(colors));
  mesh.name = `karakter-${config.id}`;
  mesh.add(root);
  // Bağlama nötr iskeletle yapılır; gövde ölçüleri sonra kemiklere uygulanır.
  mesh.bind(skeleton);
  applyBody(bones, config.body);
  // Maç grubu, hareketli kemikleri kapsayan sınırla görünürlüğü hesaplar.
  mesh.frustumCulled = false;
  return { mesh, bones };
}

/** Paylaşılan geometrileri bırakır (sadece testler ve sayfa kapanışı için). */
export function disposeCharacterGeometries(): void {
  for (const geometry of geometries.values()) geometry.dispose();
  geometries.clear();
}
