// CharacterFactory: yapılandırmadan karakter üretir. Geometri LOD başına bir kez üretilir ve paylaşılır;
// her karakterin kendi iskeleti vardır. Maç grubu ortak atlas malzemesini sağlar.
// K-2: rol; forma renklerini, baskıyı (numara/arma/desen) ve takılı ekipmanı belirler.
import { numberColor } from "@futballion/kits";
import { MeshStandardMaterial, SkinnedMesh, type BufferGeometry, type Group } from "three";
import { attachEquipment } from "./attachments";
import { buildBaseGeometry, type Lod } from "./base-mesh";
import type { CharacterConfiguration } from "./config";
import { applyBody } from "./customize";
import { hasShirtPrint, roleEquipment, type Equipment } from "./kit";
import { characterMaterial, type CharacterColors, type KitPrint } from "./materials";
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

export interface Theme {
  charcoal: string;
  silver: string;
  /** Yedek yeleği rengi. */
  lime?: string;
}

/** Rolün ekipmanına göre bölge renkleri (forma figürün kendi yüzeyine boyanır). */
export function colorsFor(config: CharacterConfiguration, theme: Theme): CharacterColors {
  const { kit, role, body } = config;
  const gear = new Set<Equipment>(roleEquipment(role));
  const official = role === "referee" || role === "assistantReferee" || role === "coach";
  const shirt = official ? theme.charcoal
    : gear.has("bib") ? theme.lime ?? "#a6ff4d"
      : gear.has("trainingShirt") ? kit.secondary
        : kit.primary;
  const shorts = official ? theme.charcoal : kit.secondary;
  return {
    body: body.bodyColor,
    shirt,
    shorts,
    socks: official ? theme.charcoal : kit.primary,
    boots: theme.charcoal,
    // Eşofman: uzun kol ve uzun pantolon.
    sleeves: gear.has("longSleeves") ? shirt : undefined,
    legs: gear.has("trousers") ? shorts : undefined,
    hands: gear.has("gloves") ? theme.silver : undefined,
  };
}

/** Numaralı formalar için baskı; hakem, yelek, antrenman ve eşofmanda undefined. */
export function printFor(config: CharacterConfiguration): KitPrint | undefined {
  if (!hasShirtPrint(config.role)) return undefined;
  const { kit } = config;
  return {
    design: { pattern: kit.pattern ?? "solid", primary: kit.primary, secondary: kit.secondary, seed: kit.patternSeed },
    number: config.number,
    numberColor: kit.numberColor ?? numberColor(kit.primary),
    crest: kit.crest === undefined ? { primary: kit.primary, secondary: kit.secondary } : kit.crest,
  };
}

export interface Character {
  mesh: SkinnedMesh;
  bones: Bones;
  equipment: Equipment[];
  attachments: Group[];
}

export function createCharacter(config: CharacterConfiguration, lod: Lod, colors: CharacterColors | MeshStandardMaterial): Character {
  const { bones, skeleton, root } = createRig();
  const mesh = new SkinnedMesh(characterGeometry(lod), colors instanceof MeshStandardMaterial ? colors : characterMaterial(colors));
  mesh.name = `karakter-${config.id}`;
  mesh.add(root);
  // Bağlama nötr iskeletle yapılır; gövde ölçüleri sonra kemiklere uygulanır.
  mesh.bind(skeleton);
  applyBody(bones, config.body);
  // Düdük, kart, bayrak ve kaptan bandı kemiklere takılır (ortak geometri).
  const equipment = roleEquipment(config.role);
  const attachments = attachEquipment(bones, equipment);
  // Maç grubu, hareketli kemikleri kapsayan sınırla görünürlüğü hesaplar.
  mesh.frustumCulled = false;
  return { mesh, bones, equipment, attachments };
}

/** Paylaşılan geometrileri bırakır (sadece testler ve sayfa kapanışı için). */
export function disposeCharacterGeometries(): void {
  for (const geometry of geometries.values()) geometry.dispose();
  geometries.clear();
}
