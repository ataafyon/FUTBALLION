import { useMemo } from "react";
import { DoubleSide } from "three";
import { FootballPitch } from "../stadium/pitch/FootballPitch";
import type { MowingPattern } from "../stadium/pitch/grass";
import {
  CENTER, createGoalNet, GOAL_HEIGHT, GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH,
} from "./geometry";

export type SceneColors = Record<"charcoal" | "deep" | "green" | "lime" | "silver", string>;

export function Field({ colors, lowQuality, ultra = false, pattern = "vertical" }: {
  colors: SceneColors; lowQuality: boolean; ultra?: boolean; pattern?: MowingPattern;
}) {
  const net = useMemo(() => lowQuality ? createGoalNet(12, 4) : createGoalNet(24, 8), [lowQuality]);
  return (
    <>
      <FootballPitch green={colors.green} silver={colors.silver} lowQuality={lowQuality} ultra={ultra} pattern={pattern} />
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
        <group key={x} position={[x, 0, CENTER]} rotation={[0, x === 0 ? Math.PI : 0, 0]}>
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
