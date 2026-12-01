import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, CanvasTexture, Color, DoubleSide, Object3D, RepeatWrapping, SRGBColorSpace, type InstancedMesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { SceneColors } from "../../scene/Field";
import { useStadiumSettings } from "../StadiumSettings";
import { rowCount, type standSeats, tierBreak } from "./layout";
import { standSurfaces } from "./surfaces";

function tierBanner(colors: SceneColors, brand: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#14213a";
  context.fillRect(0, 0, 512, 64);
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-exo2").trim();
  context.fillStyle = colors.silver;
  context.font = `italic 800 36px ${font || "sans-serif"}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(brand, 225, 34, 290);
  context.fillStyle = colors.lime;
  for (const x of [373, 393, 413]) {
    context.beginPath();
    context.moveTo(x, 47);
    context.lineTo(x + 15, 16);
    context.lineTo(x + 24, 16);
    context.lineTo(x + 9, 47);
    context.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  return texture;
}

export type SeatingProps = {
  colors: SceneColors;
  seats: ReturnType<typeof standSeats>;
  teamColors?: readonly [string, string];
};

export function StadiumStand({ colors, seats, teamColors, lowQuality }: SeatingProps & { lowQuality: boolean }) {
  const config = useStadiumSettings();
  const rows = config?.structure.rows ?? rowCount;
  const brand = config?.scoreboardBrand ?? "FUTBALLION";
  const { charcoal, silver, lime } = colors;
  const surfaces = useMemo(() => standSurfaces(charcoal, silver, lime, rows), [charcoal, silver, lime, rows]);
  const banner = useMemo(() => rows > tierBreak ? tierBanner(colors, brand) : null, [colors, brand, rows]);
  const chairs = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => {
    if (lowQuality) return new BoxGeometry(0.47, 0.32, 0.22).translate(0, 0.31, -0.09);
    const back = new BoxGeometry(0.47, 0.38, 0.085).rotateX(-0.13).translate(0, 0.4, -0.16);
    const base = new BoxGeometry(0.47, 0.1, 0.38).translate(0, 0.23, 0);
    const result = mergeGeometries([back, base])!;
    back.dispose();
    base.dispose();
    return result;
  }, [lowQuality]);
  useEffect(() => () => {
    surfaces.concrete.dispose();
    surfaces.banner.dispose();
  }, [surfaces]);
  useEffect(() => () => banner?.dispose(), [banner]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    if (!chairs.current) return;
    const mesh = chairs.current;
    const transform = new Object3D();
    const navy = new Color("#243a61");
    const dark = new Color(charcoal).lerp(navy, 0.18);
    const home = navy.clone().lerp(new Color(teamColors?.[0] ?? colors.green), 0.48);
    const away = navy.clone().lerp(new Color(teamColors?.[1] ?? silver), 0.48);
    seats.forEach(({ at, yaw, shade, section, side }, i) => {
      transform.position.set(...at);
      transform.rotation.y = yaw;
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, side === "away" ? away : section === 2 || section === 6 ? home : shade < 0.22 ? dark : navy);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [seats, charcoal, colors.green, silver, teamColors]);
  return (
    <group name="StadiumStand">
      <mesh geometry={surfaces.concrete}>
        <meshLambertMaterial vertexColors side={DoubleSide} />
      </mesh>
      {rows > tierBreak && <mesh geometry={surfaces.banner}>
        <meshBasicMaterial map={banner} color={banner ? undefined : charcoal} side={DoubleSide} />
      </mesh>}
      <instancedMesh ref={chairs} args={[geometry, undefined, seats.length]}>
        <meshLambertMaterial />
      </instancedMesh>
    </group>
  );
}
