import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CanvasTexture, Color, DoubleSide, Object3D, RepeatWrapping, SRGBColorSpace, type InstancedMesh } from "three";
import { CENTER, createCrowdRow, MIDFIELD, PITCH_LENGTH, PITCH_WIDTH } from "./geometry";
import type { SceneColors } from "./Field";
import { Perimeter, type PerimeterConfig } from "../stadium/perimeter/Perimeter";
import { TUNNEL_WIDTH } from "../stadium/perimeter/layout";

const ROW_COUNT = 4;
const TUNNEL_GAP = TUNNEL_WIDTH + 0.6;
const FAR_STAND_LENGTH = (PITCH_LENGTH - TUNNEL_GAP) / 2;
const STANDS = [
  { x: MIDFIELD, z: PITCH_WIDTH + 8, angle: 0, length: PITCH_LENGTH },
  ...[-1, 1].map((side) => ({
    x: MIDFIELD + side * (TUNNEL_GAP + FAR_STAND_LENGTH) / 2,
    z: -8, angle: Math.PI, length: FAR_STAND_LENGTH,
  })),
  { x: PITCH_LENGTH + 8, z: CENTER, angle: Math.PI / 2, length: PITCH_WIDTH },
  { x: -8, z: CENTER, angle: -Math.PI / 2, length: PITCH_WIDTH },
];

function Stand({ length, colors, lowQuality, teamColors, banner }: {
  length: number; colors: SceneColors; lowQuality: boolean;
  teamColors?: readonly [string, string]; banner: CanvasTexture | null;
}) {
  const rows = useMemo(() => Array.from({ length: ROW_COUNT }, (_, row) => row), []);
  const crowd = useMemo(() => [0, 1, 2].map((colorIndex) => new Float32Array(
    rows.flatMap((row) => createCrowdRow(length, lowQuality ? 3.4 : 1.45, row, colorIndex)),
  )), [length, lowQuality, rows]);
  const spectators = useRef<InstancedMesh>(null);
  const count = crowd.reduce((total, group) => total + group.length / 3, 0);

  useLayoutEffect(() => {
    const mesh = spectators.current;
    if (!mesh) return;
    const seat = new Object3D();
    const palette = [colors.silver, teamColors?.[0] ?? colors.green, teamColors?.[1] ?? colors.lime];
    let instance = 0;
    crowd.forEach((positions, index) => {
      const shirt = new Color(palette[index]);
      for (let i = 0; i < positions.length; i += 3) {
        seat.position.fromArray(positions, i);
        seat.position.y += 0.18;
        seat.scale.y = 0.92 + (instance % 5) * 0.04;
        seat.updateMatrix();
        mesh.setMatrixAt(instance, seat.matrix);
        mesh.setColorAt(instance++, shirt);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [crowd, colors, teamColors]);

  return (
    <>
      {rows.map((row) => {
        const height = row * 1.2 + 0.25;
        return (
          <mesh key={row} position={[0, height / 2, row * 2.2]}>
            <boxGeometry args={[length, height, 2.2]} />
            <meshStandardMaterial color={row % 2 === 0 ? colors.charcoal : colors.deep} />
          </mesh>
        );
      })}
      <instancedMesh ref={spectators} args={[undefined, undefined, count]}>
        <capsuleGeometry args={[0.23, 0.44, lowQuality ? 2 : 3, lowQuality ? 5 : 7]} />
        <meshLambertMaterial />
      </instancedMesh>
      <mesh position={[0, 0.59, -1.11]} rotation-y={Math.PI}>
        <planeGeometry args={[length, 1.1]} />
        <meshBasicMaterial color={banner ? undefined : colors.deep} map={banner} side={DoubleSide} />
      </mesh>
    </>
  );
}

function createBanner(colors: SceneColors) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-exo2").trim();
  context.fillStyle = colors.deep;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = colors.silver;
  context.font = `italic 800 24px ${font || "sans-serif"}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (let x = 85; x < canvas.width; x += 170) context.fillText("FUTBALLION", x, 32);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.repeat.x = 4;
  return texture;
}

export function Stadium({ colors, lowQuality, teamColors, perimeter }: {
  colors: SceneColors; lowQuality: boolean; teamColors?: readonly [string, string];
  perimeter?: PerimeterConfig;
}) {
  const banner = useMemo(() => createBanner(colors), [colors]);
  useEffect(() => () => banner?.dispose(), [banner]);
  return (
    <>
      <mesh position={[MIDFIELD, -0.08, CENTER]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[PITCH_LENGTH + 40, PITCH_WIDTH + 40]} />
        <meshStandardMaterial color={colors.charcoal} />
      </mesh>
      {STANDS.map(({ x, z, angle, length }) => (
        <group key={`${angle}-${x}`} position={[x, 0, z]} rotation={[0, angle, 0]}>
          <Stand length={length} colors={colors} lowQuality={lowQuality} teamColors={teamColors} banner={banner} />
        </group>
      ))}
      <Perimeter colors={colors} config={perimeter} />
      {[-12, PITCH_LENGTH + 12].flatMap((x) => [-12, PITCH_WIDTH + 12].map((z) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}
          rotation={[0, Math.atan2(MIDFIELD - x, CENTER - z), 0]}>
          <mesh position={[0, 7, 0]}>
            <boxGeometry args={[0.7, 14, 0.7]} />
            <meshStandardMaterial color={colors.deep} />
          </mesh>
          <mesh position={[0, 14, 0]} rotation={[0.35, 0, 0]}>
            <boxGeometry args={[5, 1.8, 0.65]} />
            <meshStandardMaterial color={colors.charcoal} />
          </mesh>
          {(lowQuality ? [0] : [-1.6, 0, 1.6]).map((offset) => (
            <mesh key={offset} position={[offset, 13.86, 0.4]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[lowQuality ? 4.5 : 1.25, 1.3, 0.12]} />
              <meshBasicMaterial color={colors.silver} />
            </mesh>
          ))}
        </group>
      )))}
    </>
  );
}
