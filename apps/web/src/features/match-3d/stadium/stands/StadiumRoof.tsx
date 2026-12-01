import { useEffect, useMemo } from "react";
import { DoubleSide, MeshBasicMaterial, MeshLambertMaterial } from "three";
import type { SceneColors } from "../../scene/Field";
import { MIDFIELD, CENTER } from "../../scene/geometry";
import { roofHeight } from "./layout";
import { roofSurfaces } from "./surfaces";

function roofMaterial<T extends MeshBasicMaterial | MeshLambertMaterial>(material: T) {
  material.customProgramCacheKey = () => "stadium-roof-camera";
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
        if (cameraPosition.y > ${roofHeight - 1}.0 && max(abs(eye.x), abs(eye.y)) > 0.92
          && dot(eye, vRoofWorld.xz / scale) > 0.28) discard;
      `,
    );
  };
  return material;
}

export function StadiumRoof({ colors }: { colors: SceneColors }) {
  const { charcoal, silver, lime } = colors;
  const roof = useMemo(() => roofSurfaces(charcoal, silver, lime), [charcoal, silver, lime]);
  const materials = useMemo(() => ({
    panels: roofMaterial(new MeshLambertMaterial({ side: DoubleSide, vertexColors: true })),
    lights: roofMaterial(new MeshBasicMaterial({ side: DoubleSide, vertexColors: true, toneMapped: false })),
  }), []);
  useEffect(() => () => { roof.panels.dispose(); roof.lights.dispose(); }, [roof]);
  useEffect(() => () => { materials.panels.dispose(); materials.lights.dispose(); }, [materials]);
  return (
    <group name="StadiumRoof">
      <mesh geometry={roof.panels} material={materials.panels} />
      <mesh geometry={roof.lights} material={materials.lights} />
    </group>
  );
}
