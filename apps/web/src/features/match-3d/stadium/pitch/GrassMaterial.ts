import {
  Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial,
  ShaderChunk, SRGBColorSpace,
} from "three";
import { generateGrass, type MowingPattern } from "./grass";
import { pitchMarkingShader, pitchMarkings } from "./PitchMarkings";

function grassMap(data: Uint8Array, size: number, anisotropy: number) {
  const map = new DataTexture(data, size, size);
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = anisotropy;
  // Geometri, sınır çizgisinin dış yarısı için sahanın ötesine uzanır.
  const u = pitchMarkings.lineWidth / (2 * pitchMarkings.halfLength);
  const v = pitchMarkings.lineWidth / (2 * pitchMarkings.halfWidth);
  map.repeat.set(1 + u, 1 + v);
  map.offset.set(-u / 2, -v / 2);
  map.needsUpdate = true;
  return map;
}

export function createGrassMaterial({ green, silver }: { green: string; silver: string },
  size: number, pattern: MowingPattern, anisotropy: number) {
  const { color, normal } = generateGrass(size, pattern);
  const map = grassMap(color, size, anisotropy);
  map.colorSpace = SRGBColorSpace;
  const normalMap = grassMap(normal, size, anisotropy);
  const material = new MeshStandardMaterial({ color: green, map, normalMap, metalness: 0, roughness: 0.9 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.pitchPaint = { value: new Color(silver) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 pitchMetres;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\npitchMetres = vec2(position.x, -position.y);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 pitchMetres;
        uniform vec3 pitchPaint;
        ${pitchMarkingShader}`)
      .replace("#include <map_fragment>", `
        vec4 turf = texture2D(map, vMapUv);
        vec3 viewRay = normalize(cameraPosition - vec3(pitchMetres.x, 0.0, pitchMetres.y));
        float angle = dot(viewRay.xz, vec2(0.42, 0.91));
        float paint = markingCoverage(pitchMetres);
        diffuseColor.rgb *= turf.rgb * (1.0 + (turf.a - 0.5) * angle * 0.16);
        diffuseColor.rgb = mix(diffuseColor.rgb, pitchPaint, paint);
      `).replace("#include <emissivemap_fragment>", `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += pitchPaint * (0.16 * paint);
      `)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, paint));`)
      .replace("#include <lights_fragment_begin>", ShaderChunk.lights_fragment_begin.replace(
        "directionalLightShadow.shadowIntensity,",
        `directionalLightShadow.shadowIntensity * smoothstep(0.0, 0.12,
          0.5 - max(abs(vDirectionalShadowCoord[ i ].x - 0.5), abs(vDirectionalShadowCoord[ i ].y - 0.5))),`,
      ));
  };
  return material;
}

