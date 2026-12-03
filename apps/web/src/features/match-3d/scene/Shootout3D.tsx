"use client";

import { Canvas } from "@react-three/fiber";
import { useState } from "react";

type Props = { run: number; dive: number; ballX: number; ballY: number };

function brandColors() {
  const tokens = getComputedStyle(document.documentElement);
  const value = (name: string) => tokens.getPropertyValue("--color-brand-" + name).trim();
  return { deep: value("deep"), green: value("green"), silver: value("silver"), lime: value("lime") };
}

export default function Shootout3D({ run, dive, ballX, ballY }: Props) {
  const [{ deep, green, silver, lime }] = useState(brandColors);
  return (
    <Canvas frameloop="demand" dpr={1} camera={{ position: [0, 7, 16], fov: 40 }}
      onCreated={({ camera }) => camera.lookAt(0, 1, 0)}>
      <color attach="background" args={[deep]} />
      <ambientLight intensity={2} />
      <directionalLight position={[4, 8, 4]} intensity={2} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[40, 32]} />
        <meshStandardMaterial color={green} />
      </mesh>
      {[-3.66, 3.66].map((x) => (
        <mesh key={x} position={[x, 1.22, -5]}>
          <boxGeometry args={[0.12, 2.44, 0.12]} />
          <meshStandardMaterial color={silver} />
        </mesh>
      ))}
      <mesh position={[0, 2.44, -5]}>
        <boxGeometry args={[7.44, 0.12, 0.12]} />
        <meshStandardMaterial color={silver} />
      </mesh>
      <mesh position={[0, 0.95, 4.5 - run * 1.6]}>
        <capsuleGeometry args={[0.27, 1.25]} />
        <meshStandardMaterial color={silver} />
      </mesh>
      <mesh position={[-2 * dive, 0.95 - dive * 0.45, -4.8]} rotation={[0, 0, dive * 1.1]}>
        <capsuleGeometry args={[0.27, 1.25]} />
        <meshStandardMaterial color={lime} />
      </mesh>
      <mesh position={[(ballX - 50) * 0.29, 0.18 + Math.max(0, 72 - ballY) / 55, (ballY - 46) / 4.6]}>
        <sphereGeometry args={[0.18, 16, 12]} />
        <meshStandardMaterial color={silver} />
      </mesh>
    </Canvas>
  );
}
