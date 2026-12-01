import { DataTexture, FloatType, MeshStandardMaterial, RGBAFormat, type Skeleton, type Texture } from "three";
import { BONE_NAMES, REGION_COUNT } from "./dims";
import { kitFragment } from "./kit-marks";
import { regionPalette, type CharacterColors } from "./materials";

const rowTexel = BONE_NAMES.length * 4;

export function assignPaletteRow(skeleton: Skeleton, row: number) {
  skeleton.computeBoneTexture();
  // Three yalnızca kullanılan kemik matrislerini günceller. İlk boş texel palet satırını taşır.
  skeleton.boneMatrices[rowTexel * 4] = row;
}

export function createPaletteAtlas(palettes: readonly CharacterColors[], marks?: Texture) {
  const data = new Float32Array(Math.max(1, palettes.length) * REGION_COUNT * 4);
  palettes.forEach((colors, row) => {
    const { color, roughness } = regionPalette(colors);
    color.forEach(({ r, g, b }, region) => {
      const offset = (row * REGION_COUNT + region) * 4;
      data.set([r, g, b, roughness[region]!], offset);
    });
  });
  const atlas = new DataTexture(data, REGION_COUNT, Math.max(1, palettes.length), RGBAFormat, FloatType);
  atlas.needsUpdate = true;
  const material = new MeshStandardMaterial({ metalness: 0 });
  material.customProgramCacheKey = () => marks ? "futballion-character-kit" : "futballion-character-atlas";
  material.onBeforeCompile = (shader) => {
    if (marks) shader.uniforms.kitMarks = { value: marks };
    shader.uniforms.characterAtlas = { value: atlas };
    shader.vertexShader = `attribute float region;
flat varying ivec2 paletteCell;
varying vec3 kitPoint;
${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      kitPoint = position;
      int width = textureSize(boneTexture, 0).x;
      int row = int(texelFetch(boneTexture, ivec2(${rowTexel} % width, ${rowTexel} / width), 0).r);
      paletteCell = ivec2(int(region + 0.5), row);`);
    shader.fragmentShader = `uniform sampler2D characterAtlas;
flat varying ivec2 paletteCell;
${marks ? kitFragment : "varying vec3 kitPoint;"}
${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>
      vec4 palette = texelFetch(characterAtlas, paletteCell, 0);
      vec3 tint = ${marks ? "kitColor(palette.rgb)" : "palette.rgb"};
      float neckDistance = (kitPoint.y - 1.315) * 13.0;
      float occlusion = 0.13 * exp(-neckDistance * neckDistance)
        + 0.10 * (1.0 - smoothstep(0.0, 0.20, kitPoint.y));
      diffuseColor.rgb *= tint * (1.0 - occlusion);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = palette.a;");
  };
  return { material, atlas };
}
