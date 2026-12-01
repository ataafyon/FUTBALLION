import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CanvasTexture, Color, ExtrudeGeometry, Object3D, Shape, SRGBColorSpace, type InstancedMesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { SceneColors } from "../../scene/Field";
import { MIDFIELD } from "../../scene/geometry";
import { AdvertisingBoard } from "./AdvertisingBoard";
import type { Advertisement } from "./advertising";
import { barriers, benches, BENCH_DEPTH, BENCH_TOP, BENCH_WIDTH, box, grassRunoff, technicalLines, TUNNEL_DEPTH, TUNNEL_FRONT, TUNNEL_HEIGHT, TUNNEL_TARGET, TUNNEL_WIDTH, walkways, type Box, type Point } from "./layout";

import { useStadiumSettings } from "../StadiumSettings";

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
const halfBenchDepth = BENCH_DEPTH / 2;
canopy.moveTo(-halfBenchDepth, 1.72);
canopy.quadraticCurveTo(0, BENCH_TOP * 2 - 1.72, halfBenchDepth, 1.72);
canopy.lineTo(halfBenchDepth, 1.64);
canopy.quadraticCurveTo(0, BENCH_TOP * 2 - 1.8, -halfBenchDepth, 1.64);
canopy.closePath();

function TeamBench({ bench: { x, z, seats }, colors, club }: {
  bench: typeof benches[number]; colors: SceneColors; club?: PerimeterClub;
}) {
  const ribs = useMemo(() => {
    const parts = Array.from({ length: 10 }, (_, index) =>
      new ExtrudeGeometry(canopy, { depth: 0.055, bevelEnabled: false, curveSegments: 12 })
        .translate(0, 0.012, (BENCH_WIDTH - 0.055) * index / 9));
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    return geometry;
  }, []);
  useEffect(() => () => ribs?.dispose(), [ribs]);
  const frame = [
    box(x, 0.11, z, BENCH_WIDTH, 0.22, BENCH_DEPTH),
    box(x, 0.93, z - 0.85, BENCH_WIDTH, 1.65, 0.1),
    ...[-4.94, 4.94].map((dx) => box(x + dx, 0.95, z, 0.12, 1.58, BENCH_DEPTH)),
    ...seats.map(({ at: [sx] }) => box(sx, 0.78, z - 0.27, 0.68, 0.67, 0.19)),
  ];
  return (
    <group name="TeamBench">
      <Boxes boxes={frame} color={colors.charcoal} />
      <Boxes boxes={seats.map(({ at }) => box(...at, 0.61, 0.12, 0.57))} color={colors.lime} />
      <mesh position={[x - BENCH_WIDTH / 2, 0, z]} rotation-y={Math.PI / 2}>
        <extrudeGeometry args={[canopy, { depth: BENCH_WIDTH, bevelEnabled: false, curveSegments: 12 }]} />
        <meshStandardMaterial color={colors.silver} roughness={0.28} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {ribs && <mesh geometry={ribs} position={[x - BENCH_WIDTH / 2, 0, z]} rotation-y={Math.PI / 2}>
        <meshStandardMaterial color={colors.charcoal} roughness={0.48} />
      </mesh>}
      <Crest club={club} colors={colors} at={[x, 1.84, z + 0.92]} />
    </group>
  );
}

function archTop(shape: Shape, halfWidth: number, height: number, direction: 1 | -1) {
  const side = halfWidth * direction;
  shape.lineTo(-side, 1.35);
  shape.quadraticCurveTo(-side, height, 0, height);
  shape.quadraticCurveTo(side, height, side, 1.35);
  return shape.lineTo(side, 0);
}

function arch(halfWidth: number, height: number) {
  return archTop(new Shape().moveTo(-halfWidth, 0), halfWidth, height, 1).closePath();
}

// Zemine açık kemer tek dış hatla çizilir.
function archFrame(outerWidth: number, outerHeight: number, innerWidth: number, innerHeight: number) {
  const shape = archTop(new Shape().moveTo(-outerWidth, 0), outerWidth, outerHeight, 1);
  shape.lineTo(innerWidth, 0);
  return archTop(shape, innerWidth, innerHeight, -1).closePath();
}

const cameraEquipment = [
  box(73, 1.19, -4.85, 0.58, 0.37, 0.68),
  box(73, 1.19, -4.43, 0.32, 0.27, 0.21),
  box(73, 0.54, -4.85, 0.10, 1.08, 0.10),
  box(73, 0.07, -4.85, 0.80, 0.14, 0.68),
  box(74.1, 0.26, -4.9, 0.70, 0.52, 0.62),
];

const tunnelLights = [-1.2, -2.6].flatMap((depth) => [-2.23, 2.23].map((x) =>
  box(MIDFIELD + x, 0.88, TUNNEL_FRONT + depth, 0.10, 1.76, 0.07)));

const tunnel = archFrame(TUNNEL_WIDTH / 2, TUNNEL_HEIGHT, 2.37, 2.45);
const opening = arch(2.37, 2.45);
const trim = archFrame(2.51, 2.59, 2.37, 2.45);

function PlayerTunnel({ colors, club }: { colors: SceneColors; club?: PerimeterClub }) {
  return (
    <group name="PlayerTunnel">
      <object3D name="PlayerTunnelTarget" position={TUNNEL_TARGET} />
      <mesh position={[MIDFIELD, 0, TUNNEL_FRONT - TUNNEL_DEPTH]}>
        <extrudeGeometry args={[tunnel, { depth: TUNNEL_DEPTH, bevelEnabled: false }]} />
        <meshLambertMaterial color={colors.charcoal} />
      </mesh>
      <mesh position={[MIDFIELD, 0, TUNNEL_FRONT + 0.005]}>
        <shapeGeometry args={[trim]} />
        <meshBasicMaterial color={colors.lime} />
      </mesh>
      <mesh position={[MIDFIELD, 0, TUNNEL_FRONT - TUNNEL_DEPTH + 0.005]}>
        <shapeGeometry args={[opening]} />
        <meshBasicMaterial color={colors.charcoal} />
      </mesh>
      <Boxes boxes={[box(MIDFIELD, -0.02, TUNNEL_FRONT - TUNNEL_DEPTH / 2, 4.74, 0.04, TUNNEL_DEPTH)]} color={colors.charcoal} />
      <Boxes boxes={tunnelLights} color={colors.green} />
      <Crest club={club} colors={colors} at={[MIDFIELD, 2.46, TUNNEL_FRONT + 0.01]} />
    </group>
  );
}

export function Perimeter({ colors, config }: { colors: SceneColors; config?: PerimeterConfig }) {
  const stadium = useStadiumSettings();
  const simple = stadium?.structure.roofScale === 0;
  const grass = stadium?.grassColor ?? colors.green;
  const runoff = useMemo(() => new Color(grass).multiplyScalar(0.55).getStyle(), [grass]);
  return (
    <group name="Perimeter">
      <Boxes boxes={grassRunoff} color={runoff} />
      <Boxes boxes={walkways} color={colors.deep} />
      {!simple && <Boxes boxes={barriers} color={colors.charcoal} />}
      <group name="TechnicalArea"><Boxes boxes={technicalLines} color={colors.silver} /></group>
      {!simple && <Boxes boxes={cameraEquipment} color={colors.charcoal} />}
      {!simple && <AdvertisingBoard colors={colors} ads={config?.ads} />}
      {benches.map((bench, index) => <TeamBench key={bench.x} bench={bench} colors={colors} club={config?.clubs?.[index]} />)}
      {!simple && <PlayerTunnel colors={colors} club={stadium?.crest ?? config?.clubs?.[0]} />}
    </group>
  );
}
