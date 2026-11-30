import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter,
  RepeatWrapping, type Scene,
} from "three";
import { BAR_HEIGHT, netDepth, netWave, POST_OFFSET, ROOF_DEPTH, type GoalLine, type NetImpact } from "./goal-layout";

const impacts = new WeakMap<Scene, NetImpact>();

export function showNetImpact(scene: Scene, impact?: NetImpact) {
  if (impact) impacts.set(scene, impact);
  else impacts.delete(scene);
}

function weaveTexture() {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.min(x + 0.5, y + 0.5, size - x - 0.5, size - y - 0.5);
      const alpha = Math.max(0, Math.min(1, (2.3 - distance) / 1.5));
      pixels.set([255, 255, 255, Math.round(alpha * 240)], (y * size + x) * 4);
    }
  }
  const map = new DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function netGeometry(lowQuality: boolean) {
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  const pitch = lowQuality ? 0.42 : 0.31;
  function panel(columns: number, rows: number, width: number, height: number,
    point: (u: number, v: number) => [number, number, number]) {
    const offset = positions.length / 3;
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= columns; col++) {
        const u = col / columns, v = row / rows;
        positions.push(...point(u, v));
        uv.push(u * Math.round(width / pitch), v * Math.round(height / pitch));
        if (row < rows && col < columns) {
          const a = offset + row * (columns + 1) + col, b = a + columns + 1;
          indices.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }
  }

  panel(lowQuality ? 30 : 42, lowQuality ? 12 : 16, 2 * POST_OFFSET, BAR_HEIGHT,
    (u, v) => [netDepth(v * BAR_HEIGHT), v * BAR_HEIGHT, (2 * u - 1) * POST_OFFSET]);
  const rearCount = positions.length / 3;
  panel(1, 1, 2 * POST_OFFSET, ROOF_DEPTH, (u, v) => [v * ROOF_DEPTH, BAR_HEIGHT, (2 * u - 1) * POST_OFFSET]);
  for (const side of [-POST_OFFSET, POST_OFFSET]) {
    panel(1, 1, netDepth(0), BAR_HEIGHT, (u, v) => [u * netDepth(v * BAR_HEIGHT), v * BAR_HEIGHT, side]);
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 0.5;
  return { geometry, rearCount, rest: positions };
}

export function GoalNet({ line, lowQuality }: { line: GoalLine; lowQuality: boolean }) {
  const scene = useThree((state) => state.scene);
  const { geometry, rearCount, rest } = useMemo(() => netGeometry(lowQuality), [lowQuality]);
  const map = useMemo(() => weaveTexture(), []);
  const last = useRef<NetImpact | undefined>(undefined);
  const renderedGeometry = useRef<BufferGeometry | undefined>(undefined);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => map.dispose(), [map]);

  useFrame(() => {
    const impact = impacts.get(scene);
    const active = impact?.line === line ? impact : undefined;
    if (active === last.current && (!active || renderedGeometry.current === geometry)) return;
    last.current = active;
    renderedGeometry.current = geometry;
    const position = geometry.getAttribute("position");
    for (let i = 0; i < rearCount; i++) {
      const x = rest[i * 3]!, y = rest[i * 3 + 1]!, z = rest[i * 3 + 2]!;
      position.setX(i, x + (active ? netWave(y, z, active) : 0));
    }
    position.needsUpdate = true;
  });

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={map} side={DoubleSide} transparent depthWrite={false} forceSinglePass toneMapped={false} />
    </mesh>
  );
}
