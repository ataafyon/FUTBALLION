import { DataTexture, FloatType, MeshStandardMaterial, NearestFilter, RGBAFormat, type Skeleton } from "three";
import { BONE_NAMES, REGION, REGION_COUNT } from "./dims";
import { PRINT_SIZE } from "./kit";
import { PRINT_TILE_WIDTH, printTilePixels, regionPalette, type CharacterColors, type KitPrint } from "./materials";

const rowTexel = BONE_NAMES.length * 4;
/** Palet atlasında bölge renklerinden sonraki sütun: baskı bayrakları (r = desen, g = numara/arma). */
const FLAG_COLUMN = REGION_COUNT;

export function assignPaletteRow(skeleton: Skeleton, row: number) {
  skeleton.computeBoneTexture();
  // Three yalnızca kullanılan kemik matrislerini günceller. İlk boş texel palet satırını taşır.
  skeleton.boneMatrices[rowTexel * 4] = row;
}

/** Baskı atlası: her satır bir karakterin karosu (desen | numara | arma), PRINT_SIZE yüksekliğinde. */
export function printAtlasPixels(prints: readonly (KitPrint | undefined)[]): Uint8Array {
  const rows = Math.max(1, prints.length);
  const out = new Uint8Array(PRINT_TILE_WIDTH * PRINT_SIZE * rows * 4);
  prints.forEach((print, row) => {
    if (print) out.set(printTilePixels(print), row * PRINT_TILE_WIDTH * PRINT_SIZE * 4);
  });
  return out;
}

// K-2 baskısı: köşenin bağlama pozundaki konumundan (vBind) düzlemsel yansıtma; UV dikişi numarayı bölmez.
// Ölçüler metre cinsinden (H = 1.80 m figür, +X figürün solu, +Z önü).
const PRINT_SHADER = /* glsl */ `
      vec4 palette = texelFetch(characterAtlas, paletteCell, 0);
      vec4 printFlags = texelFetch(characterAtlas, ivec2(${FLAG_COLUMN}, paletteCell.y), 0);
      vec3 base = palette.rgb;
      if (paletteCell.x == ${REGION.torso} && printFlags.r > 0.5) {
        base = printTexel(0, fract(vec2((vBind.x + 0.32) / 0.64, (vBind.y - 0.62) / 0.7))).rgb;
      }
      diffuseColor.rgb *= base;
      if (printFlags.g > 0.5) {
        vec4 ink = vec4(0.0);
        vec2 q;
        if (paletteCell.x == ${REGION.torso} && abs(vBind.x) < 0.2) {
          if (vBind.z > 0.05) {
            q = vec2((vBind.x + 0.1) / 0.2, (vBind.y - 0.86) / 0.2); // ön numara
            if (inside(q)) ink = printTexel(1, q);
            q = vec2((vBind.x - 0.07) / 0.1, (vBind.y - 1.09) / 0.1); // arma: sol göğüs (+X)
            if (inside(q)) ink = printTexel(2, q);
          } else if (vBind.z < -0.05) {
            q = vec2((-vBind.x + 0.15) / 0.3, (vBind.y - 0.84) / 0.3); // arka numara (aynalı)
            if (inside(q)) ink = printTexel(1, q);
          }
        }
        if (paletteCell.x == ${REGION.shorts} && vBind.z > 0.0 && vBind.x < 0.0) {
          q = vec2((vBind.x + 0.17) / 0.1, (vBind.y - 0.51) / 0.1); // şort: sağ ön
          if (inside(q)) ink = printTexel(1, q);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a);
      }`;

/**
 * Bütün karakterlerin paylaştığı tek malzeme. Her karakter bir satır: bölge renkleri + baskı bayrakları
 * (palet atlası) ve desen/numara/arma karosu (baskı atlası). Böylece formalı oyuncular da tek programla çizilir.
 */
export function createPaletteAtlas(palettes: readonly CharacterColors[], prints: readonly (KitPrint | undefined)[] = []) {
  const rows = Math.max(1, palettes.length);
  const width = REGION_COUNT + 1;
  const data = new Float32Array(rows * width * 4);
  palettes.forEach((colors, row) => {
    const { color, roughness } = regionPalette(colors);
    color.forEach(({ r, g, b }, region) => {
      data.set([r, g, b, roughness[region]!], (row * width + region) * 4);
    });
    const print = prints[row];
    data.set([print && print.design.pattern !== "solid" ? 1 : 0, print ? 1 : 0, 0, 0], (row * width + FLAG_COLUMN) * 4);
  });
  const atlas = new DataTexture(data, width, rows, RGBAFormat, FloatType);
  atlas.needsUpdate = true;
  const printAtlas = new DataTexture(printAtlasPixels(prints), PRINT_TILE_WIDTH, PRINT_SIZE * rows, RGBAFormat);
  printAtlas.magFilter = printAtlas.minFilter = NearestFilter; // keskin baskı
  printAtlas.needsUpdate = true;
  const material = new MeshStandardMaterial({ metalness: 0 });
  material.customProgramCacheKey = () => "futballion-character-atlas-k2";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.characterAtlas = { value: atlas };
    shader.uniforms.printAtlas = { value: printAtlas };
    shader.vertexShader = `attribute float region;
flat varying ivec2 paletteCell;
varying vec3 vBind;
${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      int width = textureSize(boneTexture, 0).x;
      int row = int(texelFetch(boneTexture, ivec2(${rowTexel} % width, ${rowTexel} / width), 0).r);
      paletteCell = ivec2(int(region + 0.5), row);
      vBind = position;`);
    shader.fragmentShader = `uniform sampler2D characterAtlas;
uniform sampler2D printAtlas;
flat varying ivec2 paletteCell;
varying vec3 vBind;
bool inside(vec2 q) { return q.x >= 0.0 && q.x <= 1.0 && q.y >= 0.0 && q.y <= 1.0; }
vec4 printTexel(int tile, vec2 uv) {
  ivec2 cell = clamp(ivec2(uv * ${PRINT_SIZE}.0), ivec2(0), ivec2(${PRINT_SIZE - 1}));
  return texelFetch(printAtlas, ivec2(tile * ${PRINT_SIZE} + cell.x, paletteCell.y * ${PRINT_SIZE} + cell.y), 0) / vec4(1.0);
}
${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>${PRINT_SHADER}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = palette.a;");
  };
  return { material, atlas, printAtlas };
}
