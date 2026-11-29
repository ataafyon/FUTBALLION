"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Field, type SceneColors } from "./Field";
import { CENTER, MIDFIELD } from "./geometry";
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

export function PitchScene({ children, lowQuality, className = "aspect-[16/10] w-full" }: {
  children?: ReactNode | ((colors: SceneColors) => ReactNode);
  lowQuality?: boolean;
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
        <Canvas camera={{ position: [62, 112, 138], fov: 38, near: 1, far: 450 }}
          dpr={simplified ? 1 : [1, 1.5]}
          shadows={!simplified}
          frameloop={children == null ? "demand" : "always"}
          onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
          fallback={<p className="p-4 text-brand-silver">Cihazınız üç boyutlu sahayı desteklemiyor.</p>}>
          <color attach="background" args={[colors.charcoal]} />
          <hemisphereLight args={[colors.silver, colors.deep, 1.8]} />
          <directionalLight position={[-35, 55, -28]} color={colors.silver}
            intensity={2.1} castShadow={!simplified}
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-72} shadow-camera-right={72}
            shadow-camera-top={65} shadow-camera-bottom={-65} shadow-camera-far={160}
            shadow-normalBias={0.08} />
          {!simplified && <directionalLight position={[42, 30, 28]} color={colors.lime} intensity={0.4} />}
          <group position={[-MIDFIELD, 0, -CENTER]}>
            <Stadium colors={colors} lowQuality={simplified} />
            <Field colors={colors} lowQuality={simplified} />
            {typeof children === "function" ? children(colors) : children}
          </group>
        </Canvas>
      )}
    </div>
  );
}
