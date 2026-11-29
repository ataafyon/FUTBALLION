import { useEffect, useMemo } from "react";
import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from "three";
import {
  CENTER, createGoalNet, GOAL_HEIGHT, GOAL_WIDTH, MIDFIELD, PITCH_LENGTH, PITCH_WIDTH, STRIPE_COUNT, toScenePosition,
} from "./geometry";

export type SceneColors = Record<"charcoal" | "deep" | "green" | "lime" | "silver", string>;

const LINE_WIDTH = 0.12;
const MARK_Y = 0.012;
const CIRCLE_RADIUS = 9.15;

function createGrassTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const grain = 222 + (Math.imul(i ^ (i >>> 6), 1597334677) >>> 27);
    data.set([grain, grain, grain, 255], i * 4);
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(3, 22);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function Markings({ color }: { color: string }) {
  const penaltyArc = Math.acos((16.5 - 11) / CIRCLE_RADIUS);
  const rectangles = [
    ...[0, PITCH_WIDTH].map((z) => [MIDFIELD, z, PITCH_LENGTH + LINE_WIDTH, LINE_WIDTH]),
    ...[0, MIDFIELD, PITCH_LENGTH].map((x) => [x, CENTER, LINE_WIDTH, PITCH_WIDTH]),
    ...[0, PITCH_LENGTH].flatMap((x) => {
      const direction = x === 0 ? 1 : -1;
      return [[16.5, 40.32], [5.5, 18.32]].flatMap(([depth, width]) => [
        [x + direction * depth, CENTER, LINE_WIDTH, width],
        [x + direction * depth / 2, CENTER - width / 2, depth, LINE_WIDTH],
        [x + direction * depth / 2, CENTER + width / 2, depth, LINE_WIDTH],
      ]);
    }),
  ];
  const arcs = [
    { x: MIDFIELD, z: CENTER, radius: CIRCLE_RADIUS, start: 0, sweep: 2 * Math.PI },
    { x: 11, z: CENTER, radius: CIRCLE_RADIUS, start: -penaltyArc, sweep: 2 * penaltyArc },
    { x: PITCH_LENGTH - 11, z: CENTER, radius: CIRCLE_RADIUS, start: Math.PI - penaltyArc, sweep: 2 * penaltyArc },
    ...[
      [0, 0, -Math.PI / 2], [0, PITCH_WIDTH, 0],
      [PITCH_LENGTH, PITCH_WIDTH, Math.PI / 2], [PITCH_LENGTH, 0, Math.PI],
    ].map(([x, z, start]) => ({ x, z, radius: 1, start, sweep: Math.PI / 2 })),
  ];

  return (
    <group>
      {rectangles.map(([x, z, length, width], index) => (
        <mesh key={index} position={[x, MARK_Y, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[length, width]} />
          <meshStandardMaterial color={color} roughness={0.4} emissive={color} emissiveIntensity={0.12} />
        </mesh>
      ))}
      {arcs.map(({ x, z, radius, start, sweep }) => (
        <mesh key={`${x}-${z}`} position={[x, MARK_Y, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius - LINE_WIDTH / 2, radius + LINE_WIDTH / 2, 48, 1, start, sweep]} />
          <meshStandardMaterial color={color} roughness={0.4} emissive={color} emissiveIntensity={0.12} />
        </mesh>
      ))}
      {[11, MIDFIELD, PITCH_LENGTH - 11].map((x) => (
        <mesh key={x} position={[x, MARK_Y, CENTER]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.12, 12]} />
          <meshStandardMaterial color={color} roughness={0.4} emissive={color} emissiveIntensity={0.12} />
        </mesh>
      ))}
    </group>
  );
}

export function Field({ colors, lowQuality }: { colors: SceneColors; lowQuality: boolean }) {
  const net = useMemo(() => lowQuality ? createGoalNet(12, 4) : createGoalNet(24, 8), [lowQuality]);
  const grass = useMemo(() => createGrassTexture(), []);
  useEffect(() => () => grass.dispose(), [grass]);
  const stripeLength = PITCH_LENGTH / STRIPE_COUNT;
  const darkerGrass = useMemo(() => new Color(colors.green).lerp(new Color(colors.deep), 0.32), [colors.green, colors.deep]);

  return (
    <>
      {Array.from({ length: STRIPE_COUNT }, (_, index) => (
        <mesh key={index} position={[(index + 0.5) * stripeLength, 0, CENTER]}
          rotation={[-Math.PI / 2, 0, 0]} receiveShadow={!lowQuality}>
          <planeGeometry args={[stripeLength, PITCH_WIDTH]} />
          <meshStandardMaterial color={index % 2 === 0 ? colors.green : darkerGrass} map={grass} roughness={0.94} />
        </mesh>
      ))}
      <Markings color={colors.silver} />
      {[0, PITCH_LENGTH].flatMap((x) => [0, PITCH_WIDTH].map((z) => (
        <group key={`${x}-${z}`} position={[x, 0, z]} rotation-y={x === 0 ? 0 : Math.PI}>
          <mesh position-y={0.78}>
            <cylinderGeometry args={[0.024, 0.024, 1.56, 6]} />
            <meshStandardMaterial color={colors.silver} />
          </mesh>
          <mesh position={[0.19, 1.35, 0]}>
            <planeGeometry args={[0.38, 0.29]} />
            <meshBasicMaterial color={colors.lime} side={DoubleSide} />
          </mesh>
        </group>
      )))}
      {[0, PITCH_LENGTH].map((x) => (
        <group key={x} position={toScenePosition({ x, y: CENTER })} rotation={[0, x === 0 ? Math.PI : 0, 0]}>
          {[-GOAL_WIDTH / 2, GOAL_WIDTH / 2].map((z) => (
            <mesh key={z} position={[0, GOAL_HEIGHT / 2, z]} castShadow={!lowQuality}>
              <boxGeometry args={[0.12, GOAL_HEIGHT, 0.12]} />
              <meshStandardMaterial color={colors.silver} />
            </mesh>
          ))}
          <mesh position={[0, GOAL_HEIGHT, 0]} castShadow={!lowQuality}>
            <boxGeometry args={[0.12, 0.12, GOAL_WIDTH + 0.12]} />
            <meshStandardMaterial color={colors.silver} />
          </mesh>
          <lineSegments>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" args={[net, 3]} />
            </bufferGeometry>
            <lineBasicMaterial color={colors.silver} transparent opacity={0.45} depthWrite={false} />
          </lineSegments>
        </group>
      ))}
    </>
  );
}
