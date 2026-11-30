// CharacterMaterials: PBR, metalik 0 (docs/KARAKTER.md §4).
// Renk ve pürüzlülük köşenin bölgesinden gelir; geometri tüm karakterlerde ortaktır.
// Maçta ve önizlemede karakterler palette-atlas.ts'teki ortak atlas malzemesini kullanır;
// K-2'nin desen, numara ve arma baskısı da o atlastadır. Bu dosya bölge renklerini ve baskı dokusunu üretir.
import { Color, MeshStandardMaterial } from "three";
import { REGION, REGION_COUNT } from "./dims";
import { PATTERN_SIZE, PRINT_SIZE, crestPixels, numberPixels, patternPixels, type KitDesign } from "./kit";

export const ROUGHNESS = { body: 0.75, cloth: 0.88, boot: 0.5 } as const;

export interface CharacterColors {
  body: string;
  shirt: string;
  shorts: string;
  socks: string;
  boots: string;
  /** Kol bölgesi: kısa kolda gövde rengi, eşofmanda üst rengi. */
  sleeves?: string;
  /** Bacak bölgesi: şortta gövde rengi, eşofman altında pantolon rengi. */
  legs?: string;
  /** Kaleci eldiveni gibi el rengi; yoksa gövde rengi. */
  hands?: string;
}

/** Bölge → renk ve pürüzlülük. */
export function regionPalette(colors: CharacterColors): { color: Color[]; roughness: number[] } {
  const color: Color[] = Array.from({ length: REGION_COUNT }, () => new Color(colors.body));
  const roughness = Array.from({ length: REGION_COUNT }, (): number => ROUGHNESS.body);
  const set = (region: number, value: string, rough: number) => {
    color[region] = new Color(value);
    roughness[region] = rough;
  };
  set(REGION.torso, colors.shirt, ROUGHNESS.cloth);
  set(REGION.shorts, colors.shorts, ROUGHNESS.cloth);
  set(REGION.sock, colors.socks, ROUGHNESS.cloth);
  set(REGION.boot, colors.boots, ROUGHNESS.boot);
  if (colors.sleeves) set(REGION.arm, colors.sleeves, ROUGHNESS.cloth);
  if (colors.legs) set(REGION.leg, colors.legs, ROUGHNESS.cloth);
  if (colors.hands) set(REGION.hand, colors.hands, ROUGHNESS.cloth);
  return { color, roughness };
}

/** Bir karakterin forma baskısı (K-2): desen, numara ve göğüs arması. */
export interface KitPrint {
  design: KitDesign;
  number?: number;
  numberColor: string;
  crest: { primary: string; secondary: string } | null;
}

/** Baskı karosunun genişliği: desen | numara | arma, her biri PRINT_SIZE kare. */
export const PRINT_TILE_WIDTH = PRINT_SIZE * 3;

/** Baskı sayfası: numara (sol) ve arma (sağ), 2 × PRINT_SIZE genişlik. Ön, arka ve şort numarası buradan okunur. */
export function printPixels(number: number | undefined, numberColor: string, crest: { primary: string; secondary: string } | null): Uint8Array {
  const size = PRINT_SIZE;
  const digits = numberPixels(number, numberColor, size);
  const badge = crest ? crestPixels(crest.primary, crest.secondary, size) : new Uint8Array(size * size * 4);
  const out = new Uint8Array(size * 2 * size * 4);
  for (let y = 0; y < size; y++) {
    out.set(digits.subarray(y * size * 4, (y + 1) * size * 4), y * size * 2 * 4);
    out.set(badge.subarray(y * size * 4, (y + 1) * size * 4), (y * size * 2 + size) * 4);
  }
  return out;
}

/** Atlas satırı için tam karo: desen | numara | arma (PRINT_TILE_WIDTH × PRINT_SIZE). */
export function printTilePixels(print: KitPrint): Uint8Array {
  if (PATTERN_SIZE !== PRINT_SIZE) throw new Error("Desen ve baskı boyu aynı olmalı.");
  const size = PRINT_SIZE;
  const pattern = patternPixels(print.design, size);
  const sheet = printPixels(print.number, print.numberColor, print.crest);
  const out = new Uint8Array(PRINT_TILE_WIDTH * size * 4);
  for (let y = 0; y < size; y++) {
    out.set(pattern.subarray(y * size * 4, (y + 1) * size * 4), y * PRINT_TILE_WIDTH * 4);
    out.set(sheet.subarray(y * size * 2 * 4, (y + 1) * size * 2 * 4), (y * PRINT_TILE_WIDTH + size) * 4);
  }
  return out;
}

const cache = new Map<string, MeshStandardMaterial>();

/** Baskısız tek karakter malzemesi (atlas dışı kullanım ve testler için); renklere göre paylaşılır. */
export function characterMaterial(colors: CharacterColors): MeshStandardMaterial {
  const key = JSON.stringify(colors);
  const cached = cache.get(key);
  if (cached) return cached;
  const palette = regionPalette(colors);
  const material = new MeshStandardMaterial({ metalness: 0, roughness: ROUGHNESS.body });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.regionColor = { value: palette.color };
    shader.uniforms.regionRoughness = { value: palette.roughness };
    // Bölge numarası üçgen boyunca karışmasın (1 ile 4 arası 2–3 başka bölgenin rengine denk gelir): flat.
    shader.vertexShader = `attribute float region;\nflat varying float vRegion;\n${shader.vertexShader}`
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRegion = region;");
    shader.fragmentShader = `uniform vec3 regionColor[${REGION_COUNT}];\nuniform float regionRoughness[${REGION_COUNT}];\nflat varying float vRegion;\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", "#include <color_fragment>\nint r = int(vRegion + 0.5);\ndiffuseColor.rgb *= regionColor[r];")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = regionRoughness[int(vRegion + 0.5)];");
  };
  // Aynı gölgelendirici kodu: renkler uniform olduğundan program paylaşılır.
  material.customProgramCacheKey = () => "futballion-character";
  cache.set(key, material);
  return material;
}

/** Önbellekteki malzemeleri bırakır (sahne kapanınca). */
export function disposeCharacterMaterials(): void {
  for (const material of cache.values()) material.dispose();
  cache.clear();
}
