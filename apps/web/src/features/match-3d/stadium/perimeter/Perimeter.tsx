import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CanvasTexture, Object3D, Shape, SRGBColorSpace, type InstancedMesh } from "three";
import type { SceneColors } from "../../scene/Field";
import { MIDFIELD } from "../../scene/geometry";
import { AdvertisingBoard } from "./AdvertisingBoard";
import type { Advertisement } from "./advertising";
import { barriers, benches, BENCH_WIDTH, box, grassRunoff, technicalLines, TUNNEL_TARGET, TUNNEL_WIDTH, walkways, type Box, type Point } from "./layout";

export type PerimeterClub = { shortName: string; primaryColor: string };
export type PerimeterConfig = {
  ads?: readonly Advertisement[];
  clubs?: readonly [PerimeterClub, PerimeterClub];
};

function Boxes({ boxes, color }: { boxes: readonly Box[]; color: string }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const transform = new Object3D();
    boxes.forEach(({ at, size }, index) => {
      transform.position.set(...at);
      transform.scale.set(...size);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [boxes]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, boxes.length]}>
      <boxGeometry />
      <meshLambertMaterial color={color} />
    </instancedMesh>
  );
}

function Crest({ club, colors, at }: { club?: PerimeterClub; colors: SceneColors; at: Point }) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.beginPath();
    ctx.moveTo(12, 10); ctx.lineTo(116, 10); ctx.lineTo(107, 82);
    ctx.quadraticCurveTo(97, 106, 64, 122); ctx.quadraticCurveTo(31, 106, 21, 82);
    ctx.closePath();
    ctx.fillStyle = club?.primaryColor ?? colors.deep;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = colors.lime;
    ctx.stroke();
    ctx.fillStyle = colors.charcoal;
    ctx.fillRect(23, 37, 82, 40);
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-exo2").trim();
    ctx.font = `italic 800 32px ${font || "sans-serif"}`;
    ctx.fillStyle = colors.silver;
    ctx.textAlign = "center";
    ctx.fillText(club?.shortName ?? "F", 64, 68, 75);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, [club, colors]);
  useEffect(() => () => map?.dispose(), [map]);
  return (
    <mesh position={at}>
      <planeGeometry args={[0.68, 0.68]} />
      <meshBasicMaterial map={map} transparent alphaTest={0.5} />
    </mesh>
  );
}

const canopy = new Shape();
canopy.moveTo(-0.9, 1.72);
canopy.quadraticCurveTo(0, 2.4, 0.9, 1.72);
canopy.lineTo(0.9, 1.64);
canopy.quadraticCurveTo(0, 2.32, -0.9, 1.64);
canopy.closePath();

function TeamBench({ bench: { x, z, seats }, colors, club }: {
  bench: typeof benches[number]; colors: SceneColors; club?: PerimeterClub;
}) {
  const frame = [
    box(x, 0.11, z, BENCH_WIDTH, 0.22, 1.8),
    box(x, 0.93, z - 0.85, BENCH_WIDTH, 1.65, 0.1),
    ...[-4.94, 4.94].map((dx) => box(x + dx, 0.95, z, 0.12, 1.58, 1.8)),
    ...seats.map(({ at: [sx] }) => box(sx, 0.78, z - 0.27, 0.68, 0.67, 0.19)),
  ];
  return (
    <group name="TeamBench">
      <Boxes boxes={frame} color={colors.charcoal} />
      <Boxes boxes={seats.map(({ at }) => box(...at, 0.61, 0.12, 0.57))} color={colors.lime} />
      <mesh position={[x - BENCH_WIDTH / 2, 0, z]} rotation-y={Math.PI / 2}>
        <extrudeGeometry args={[canopy, { depth: BENCH_WIDTH, bevelEnabled: false, curveSegments: 12 }]} />
        <meshLambertMaterial color={colors.silver} transparent opacity={0.36} depthWrite={false} />
      </mesh>
      <Crest club={club} colors={colors} at={[x, 1.84, z + 0.92]} />
    </group>
  );
}

function arch(halfWidth: number, rise: number) {
  const shape = new Shape().moveTo(-halfWidth, 0).lineTo(-halfWidth, 1.35);
  shape.quadraticCurveTo(-halfWidth, 1.35 + rise, 0, 1.35 + rise);
  shape.quadraticCurveTo(halfWidth, 1.35 + rise, halfWidth, 1.35);
  return shape.lineTo(halfWidth, 0).closePath();
}

const tunnel = arch(TUNNEL_WIDTH / 2, 1.45);
const opening = arch(2.37, 1.1);
const trim = arch(2.46, 1.19);
tunnel.holes.push(opening);
trim.holes.push(opening);

function PlayerTunnel({ colors, club }: { colors: SceneColors; club?: PerimeterClub }) {
  return (
    <group name="PlayerTunnel">
      <object3D name="PlayerTunnelTarget" position={TUNNEL_TARGET} />
      <mesh position={[MIDFIELD, 0, -11.3]}>
        <extrudeGeometry args={[tunnel, { depth: 4, bevelEnabled: false }]} />
        <meshLambertMaterial color={colors.charcoal} />
      </mesh>
      <mesh position={[MIDFIELD, 0, -7.28]}>
        <shapeGeometry args={[trim]} />
        <meshBasicMaterial color={colors.lime} />
      </mesh>
      <mesh position={[MIDFIELD, 0, -11.29]}>
        <shapeGeometry args={[opening]} />
        <meshBasicMaterial color={colors.charcoal} />
      </mesh>
      <Boxes boxes={[box(MIDFIELD, -0.02, -9.3, 4.74, 0.04, 4)]} color={colors.charcoal} />
      <Crest club={club} colors={colors} at={[MIDFIELD, 2.46, -7.26]} />
    </group>
  );
}

export function Perimeter({ colors, config }: { colors: SceneColors; config?: PerimeterConfig }) {
  return (
    <group name="Perimeter">
      <Boxes boxes={grassRunoff} color={colors.green} />
      <Boxes boxes={walkways} color={colors.deep} />
      <Boxes boxes={barriers} color={colors.charcoal} />
      <group name="TechnicalArea"><Boxes boxes={technicalLines} color={colors.silver} /></group>
      <AdvertisingBoard colors={colors} ads={config?.ads} />
      {benches.map((bench, index) => <TeamBench key={bench.x} bench={bench} colors={colors} club={config?.clubs?.[index]} />)}
      <PlayerTunnel colors={colors} club={config?.clubs?.[0]} />
    </group>
  );
}
