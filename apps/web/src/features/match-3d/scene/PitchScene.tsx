"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from "three";
import { BROADCAST_POSITION } from "../camera/camera-path";
import { Field, type SceneColors } from "./Field";
import { CENTER, MIDFIELD } from "./geometry";
import { PlayerMeshes } from "./PlayerMeshes";
import { Stadium } from "./Stadium";

const MOBILE_QUERY = "(max-width: 767px), (orientation: landscape) and (max-height: 540px)";

function subscribeToMobile(onChange: () => void) {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isMobile() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

const getServerQuality = () => true;

const FLOODLIGHTS = [[-64, 18, -45], [64, 18, 45], [-64, 18, 45], [64, 18, -45]] as const;

export function PitchScene({ children, lowQuality, teamColors, className = "aspect-[16/10] w-full" }: {
  children?: ReactNode | ((colors: SceneColors) => ReactNode);
  lowQuality?: boolean;
  teamColors?: readonly [string, string];
  className?: string;
}) {
  const mobile = useSyncExternalStore(subscribeToMobile, isMobile, getServerQuality);
  const simplified = lowQuality ?? mobile;
  const container = useRef<HTMLDivElement>(null);
  const [colors, setColors] = useState<SceneColors>();

  useEffect(() => {
    if (!container.current) return;
    const theme = getComputedStyle(container.current);
    const color = (name: keyof SceneColors) => theme.getPropertyValue(`--color-brand-${name}`).trim();
    // Tema, tarayıcıda okunduktan sonra tuvali başlat.
    const frame = requestAnimationFrame(() => setColors({
      charcoal: color("charcoal"), deep: color("deep"), green: color("green"),
      lime: color("lime"), silver: color("silver"),
    }));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={container} role="img" aria-label="Gece ışıkları altında üç boyutlu futbol sahası"
      className={className + " overflow-hidden rounded-xl bg-brand-charcoal"}>
      {colors && (
        <Canvas camera={{ position: [...BROADCAST_POSITION], fov: 38, near: 1, far: 300 }}
          dpr={simplified ? 1 : [1, 1.5]}
          shadows={simplified ? false : { type: PCFSoftShadowMap }}
          frameloop={children == null ? "demand" : "always"}
          onCreated={({ camera, gl }) => {
            camera.lookAt(0, 0, 0);
            gl.toneMapping = ACESFilmicToneMapping;
            gl.outputColorSpace = SRGBColorSpace;
          }}
          fallback={<p className="p-4 text-brand-silver">Cihazınız üç boyutlu sahayı desteklemiyor.</p>}>
          <color attach="background" args={[colors.charcoal]} />
          <hemisphereLight args={[colors.silver, colors.deep, 1.65]} />
          {FLOODLIGHTS.slice(0, simplified ? 2 : 4).map((position, index) => (
            <directionalLight key={index} position={[...position]} color={colors.silver}
              intensity={simplified ? 1.2 : index === 0 ? 1.65 : 0.55} castShadow={!simplified && index === 0}
              shadow-mapSize={[2048, 2048]} shadow-camera-left={-64} shadow-camera-right={64}
              shadow-camera-top={40} shadow-camera-bottom={-40} shadow-camera-far={165}
              shadow-normalBias={0.035} />
          ))}
          <group position={[-MIDFIELD, 0, -CENTER]}>
            <Stadium colors={colors} lowQuality={simplified} teamColors={teamColors} />
            <Field colors={colors} lowQuality={simplified} />
            <PlayerMeshes lowQuality={simplified} shadowColor={colors.charcoal}>
              {typeof children === "function" ? children(colors) : children}
            </PlayerMeshes>
          </group>
        </Canvas>
      )}
    </div>
  );
}
