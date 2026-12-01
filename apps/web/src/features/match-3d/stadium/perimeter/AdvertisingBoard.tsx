import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CanvasTexture, InstancedBufferAttribute, LinearFilter, MeshBasicMaterial, Object3D, PlaneGeometry, SRGBColorSpace, type InstancedMesh } from "three";
import { useStadiumSettings } from "../StadiumSettings";
import { stadiumQuality } from "../../quality/quality";
import type { SceneColors } from "../../scene/Field";
import { advertisingAtlas, paintAdvertisingAtlas, TILE_HEIGHT, TILE_WIDTH, type Advertisement } from "./advertising";
import { BOARD_DEPTH, BOARD_HEIGHT, BOARD_SCREEN_OFFSET, boards } from "./layout";

export function AdvertisingBoard({ colors, ads }: { colors: SceneColors; ads?: readonly Advertisement[] }) {
  const config = useStadiumSettings();
  const animated = !config || stadiumQuality[config.quality].animatedAds;
  const cases = useRef<InstancedMesh>(null);
  const screens = useRef<InstancedMesh>(null);
  const tiles = useMemo(() => advertisingAtlas(colors, ads), [colors, ads]);
  const display = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = TILE_WIDTH;
    canvas.height = tiles.length * TILE_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-exo2").trim();
    paintAdvertisingAtlas(context, tiles, font);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearFilter;
    texture.generateMipmaps = false;
    const geometry = new PlaneGeometry(1, 1);
    geometry.setAttribute("adTile", new InstancedBufferAttribute(
      new Float32Array(boards.flatMap((_, i) => {
        const { v, height, speed } = tiles[i % tiles.length];
        return [v, height, speed];
      })), 3,
    ));
    const material = new MeshBasicMaterial({ map: texture });
    const time = { value: 0 };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.adTime = time;
      shader.vertexShader = "attribute vec3 adTile; varying vec3 vAdTile;\n" + shader.vertexShader
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvAdTile = adTile;");
      shader.fragmentShader = "uniform float adTime; varying vec3 vAdTile;\n" + shader.fragmentShader
        .replace("#include <map_fragment>", `
          vec2 adUv = vec2(fract(vMapUv.x - adTime * vAdTile.z),
            vAdTile.x + (0.5 + vMapUv.y * ${TILE_HEIGHT - 1}.0) * vAdTile.y / ${TILE_HEIGHT}.0);
          diffuseColor *= texture2D(map, adUv);
        `);
    };
    return { texture, geometry, material, updateTime: (seconds: number) => { time.value = seconds; } };
  }, [tiles]);
  useEffect(() => () => {
    display?.texture.dispose();
    display?.geometry.dispose();
    display?.material.dispose();
  }, [display]);
  useFrame(({ clock }) => display?.updateTime(animated ? clock.elapsedTime : 0));

  useLayoutEffect(() => {
    const transform = new Object3D();
    boards.forEach(({ at, yaw, width }, i) => {
      transform.position.set(...at);
      transform.rotation.y = yaw;
      transform.scale.set(width, BOARD_HEIGHT, BOARD_DEPTH);
      transform.updateMatrix();
      cases.current?.setMatrixAt(i, transform.matrix);
      transform.translateZ(BOARD_SCREEN_OFFSET);
      transform.scale.set(width - 0.12, BOARD_HEIGHT - 0.1, 1);
      transform.updateMatrix();
      screens.current?.setMatrixAt(i, transform.matrix);
    });
    for (const mesh of [cases.current, screens.current]) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [display]);

  return (
    <group name="AdvertisingBoard">
      <instancedMesh ref={cases} args={[undefined, undefined, boards.length]}>
        <boxGeometry />
        <meshLambertMaterial color={colors.charcoal} />
      </instancedMesh>
      {display && <instancedMesh ref={screens} args={[display.geometry, display.material, boards.length]} />}
    </group>
  );
}
