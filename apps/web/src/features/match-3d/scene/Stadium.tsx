import { useMemo } from "react";
import { CENTER, createCrowdRow, MIDFIELD, PITCH_LENGTH, PITCH_WIDTH } from "./geometry";
import type { SceneColors } from "./Field";

const ROW_COUNT = 4;
const STANDS = [
  { x: MIDFIELD, z: PITCH_WIDTH + 8, angle: 0, length: PITCH_LENGTH },
  { x: MIDFIELD, z: -8, angle: Math.PI, length: PITCH_LENGTH },
  { x: PITCH_LENGTH + 8, z: CENTER, angle: Math.PI / 2, length: PITCH_WIDTH },
  { x: -8, z: CENTER, angle: -Math.PI / 2, length: PITCH_WIDTH },
];

function Stand({ length, colors, lowQuality }: { length: number; colors: SceneColors; lowQuality: boolean }) {
  const rows = useMemo(() => Array.from({ length: ROW_COUNT }, (_, row) => row), []);
  const crowd = useMemo(() => [0, 1, 2].map((colorIndex) => new Float32Array(
    rows.flatMap((row) => createCrowdRow(length, lowQuality ? 3.4 : 1.45, row, colorIndex)),
  )), [length, lowQuality, rows]);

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
      {[colors.silver, colors.green, colors.lime].map((color, index) => (
        <points key={index}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[crowd[index], 3]} />
          </bufferGeometry>
          <pointsMaterial color={color} size={0.62} />
        </points>
      ))}
      <mesh position={[0, 4.1, 7.7]}>
        <boxGeometry args={[length, 0.16, 0.14]} />
        <meshBasicMaterial color={colors.lime} />
      </mesh>
    </>
  );
}

export function Stadium({ colors, lowQuality }: { colors: SceneColors; lowQuality: boolean }) {
  return (
    <>
      <mesh position={[MIDFIELD, -0.08, CENTER]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[PITCH_LENGTH + 40, PITCH_WIDTH + 40]} />
        <meshStandardMaterial color={colors.charcoal} />
      </mesh>
      {STANDS.map(({ x, z, angle, length }) => (
        <group key={angle} position={[x, 0, z]} rotation={[0, angle, 0]}>
          <Stand length={length} colors={colors} lowQuality={lowQuality} />
        </group>
      ))}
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
          {[-1.6, 0, 1.6].map((offset) => (
            <mesh key={offset} position={[offset, 13.86, 0.4]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[1.25, 1.3, 0.12]} />
              <meshBasicMaterial color={colors.silver} />
            </mesh>
          ))}
        </group>
      )))}
    </>
  );
}
