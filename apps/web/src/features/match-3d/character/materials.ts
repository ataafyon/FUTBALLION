// CharacterMaterials: PBR, metalik 0 (docs/KARAKTER.md §4).
// Renk ve pürüzlülük köşenin bölgesinden gelir; geometri tüm karakterlerde ortaktır.
// Aynı forma renklerini kullanan bütün karakterler aynı malzemeyi paylaşır (önbellek).
import { Color, MeshStandardMaterial } from "three";
import { REGION, REGION_COUNT } from "./dims";

export const ROUGHNESS = { body: 0.67, cloth: 0.88, boot: 0.5 } as const;

export interface CharacterColors {
  body: string;
  shirt: string;
  shorts: string;
  socks: string;
  boots: string;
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
  set(REGION.sleeve, colors.shirt, ROUGHNESS.cloth);
  set(REGION.shortLeg, colors.shorts, ROUGHNESS.cloth);
  set(REGION.shorts, colors.shorts, ROUGHNESS.cloth);
  set(REGION.sock, colors.socks, ROUGHNESS.cloth);
  set(REGION.boot, colors.boots, ROUGHNESS.boot);
  if (colors.hands) set(REGION.hand, colors.hands, ROUGHNESS.cloth);
  return { color, roughness };
}

const cache = new Map<string, MeshStandardMaterial>();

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
