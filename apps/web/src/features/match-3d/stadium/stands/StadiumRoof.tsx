import { useEffect, useMemo } from "react";
import { DoubleSide, MeshBasicMaterial, MeshLambertMaterial } from "three";
import type { SceneColors } from "../../scene/Field";
import { MIDFIELD, CENTER } from "../../scene/geometry";
import { useStadiumSettings } from "../StadiumSettings";
import { roofHeight } from "./layout";
import { roofSurfaces } from "./surfaces";

function roofMaterial<T extends MeshBasicMaterial | MeshLambertMaterial>(material: T, height: number) {
  material.customProgramCacheKey = () => `stadium-roof-camera-${height}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec3 vRoofWorld;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRoofWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
    );
    shader.fragmentShader = "varying vec3 vRoofWorld;\n" + shader.fragmentShader.replace(
      "#include <clipping_planes_fragment>", `
        #include <clipping_planes_fragment>
        // Yüksek ve dışarıdaki kameralarda sadece kameraya bakan saçak kesilir.
        vec2 scale = vec2(${(MIDFIELD + 16).toFixed(2)}, ${(CENTER + 16).toFixed(2)});
        vec2 eye = cameraPosition.xz / scale;
        if (cameraPosition.y > ${(height - 1).toFixed(2)} && max(abs(eye.x), abs(eye.y)) > 0.92
          && dot(eye, vRoofWorld.xz / scale) > 0.28) discard;
      `,
    );
  };
  return material;
}

export function StadiumRoof({ colors, visible }: { colors: SceneColors; visible: boolean }) {
  const scale = useStadiumSettings()?.structure.roofScale ?? 1;
  const { charcoal, silver, lime } = colors;
  const roof = useMemo(() => roofSurfaces(charcoal, silver, lime, scale), [charcoal, silver, lime, scale]);
  const materials = useMemo(() => ({
    panels: roofMaterial(new MeshLambertMaterial({ side: DoubleSide, vertexColors: true, emissive: charcoal, emissiveIntensity: 0.7 }), roofHeight * scale),
    lights: roofMaterial(new MeshBasicMaterial({ side: DoubleSide, vertexColors: true, toneMapped: false }), roofHeight * scale),
  }), [charcoal, scale]);
  useEffect(() => () => { roof.panels.dispose(); roof.lights.dispose(); }, [roof]);
  useEffect(() => () => { materials.panels.dispose(); materials.lights.dispose(); }, [materials]);
  if (scale === 0) return null;
  return (
    <group name="StadiumRoof" visible={visible} scale-y={scale}>
      <mesh geometry={roof.panels} material={materials.panels} />
      <mesh geometry={roof.lights} material={materials.lights} />
    </group>
  );
}
