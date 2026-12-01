"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ACESFilmicToneMapping, PCFSoftShadowMap, PerspectiveCamera, SRGBColorSpace } from "three";
import { BROADCAST_FOV, BROADCAST_POSITION, MOBILE_BROADCAST_FOV, mobileBroadcastPosition } from "../camera/camera-path";
import { pitchPixelRatio } from "../quality/render-quality";
import type { MowingPattern } from "../stadium/pitch/grass";
import type { PerimeterConfig } from "../stadium/perimeter/Perimeter";
import type { CrowdDensity } from "../stadium/stands/layout";
import type { CrowdFrame } from "../stadium/stands/StadiumCrowd";
import { Field, type SceneColors } from "./Field";
import { FollowShadow } from "./FollowShadow";
import { pitchOrigin } from "./geometry";
import { PlayerMeshes } from "./PlayerMeshes";
import { Stadium } from "./Stadium";

const MOBILE_QUERY = "(max-width: 767px), (orientation: landscape) and (max-height: 540px)";
const PORTRAIT_PHONE_QUERY = "(orientation: portrait) and (max-width: 767px)";

function subscribeToQuery(media: string, onChange: () => void) {
  const query = window.matchMedia(media);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const subscribeToMobile = (onChange: () => void) => subscribeToQuery(MOBILE_QUERY, onChange);
const subscribeToPortrait = (onChange: () => void) => subscribeToQuery(PORTRAIT_PHONE_QUERY, onChange);
const isMobile = () => window.matchMedia(MOBILE_QUERY).matches;
const isPortraitPhone = () => window.matchMedia(PORTRAIT_PHONE_QUERY).matches;
const getServerQuality = () => true;
const getServerPortrait = () => false;

function CameraLens({ portrait }: { portrait: boolean }) {
  const player = useRef<HTMLElement | null>(null);
  useFrame(({ camera, gl }) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    if (portrait) player.current ??= gl.domElement.closest<HTMLElement>("[data-camera-mode]");
    const broadcast = portrait && player.current?.dataset.cameraMode === "broadcast";
    const fov = broadcast ? MOBILE_BROADCAST_FOV : BROADCAST_FOV;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    // Canlı sahne önce karedeki konumu yazar, telefon açısı ardından uygulanır.
    if (broadcast) {
      const { x, y, z } = camera.position;
      const pose = mobileBroadcastPosition([x, y, z]);
      camera.position.set(...pose.position);
      camera.lookAt(...pose.target);
    }
  }, -1);
  return null;
}

const FLOODLIGHTS = [[-64, 18, -45], [64, 18, 45], [-64, 18, 45], [64, 18, -45]] as const;

export function PitchScene({ children, lowQuality, ultra = false, pattern, teamColors, perimeter,
  crowdDensity, readCrowdFrame, animate = children != null, className = "aspect-[16/10] w-full" }: {
  children?: ReactNode | ((colors: SceneColors, mobile: boolean) => ReactNode);
  lowQuality?: boolean;
  ultra?: boolean;
  pattern?: MowingPattern;
  teamColors?: readonly [string, string];
  perimeter?: PerimeterConfig;
  crowdDensity?: CrowdDensity;
  readCrowdFrame?: () => CrowdFrame;
  animate?: boolean;
  className?: string;
}) {
  const mobile = useSyncExternalStore(subscribeToMobile, isMobile, getServerQuality);
  const portrait = useSyncExternalStore(subscribeToPortrait, isPortraitPhone, getServerPortrait);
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
        <Canvas camera={{ position: [...BROADCAST_POSITION], fov: BROADCAST_FOV, near: 1, far: 300 }}
          dpr={pitchPixelRatio(window.devicePixelRatio, mobile, simplified)}
          gl={{ antialias: true }}
          shadows={simplified ? false : { type: PCFSoftShadowMap }}
          frameloop={animate ? "always" : "demand"}
          onCreated={({ camera, gl }) => {
            camera.lookAt(0, 0, 0);
            gl.toneMapping = ACESFilmicToneMapping;
            gl.outputColorSpace = SRGBColorSpace;
          }}
          fallback={<p className="p-4 text-brand-silver">Cihazınız üç boyutlu sahayı desteklemiyor.</p>}>
          <CameraLens portrait={portrait} />
          <color attach="background" args={[colors.charcoal]} />
          <mesh position={[0, -0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[600, 600]} />
            <meshBasicMaterial color={colors.deep} />
          </mesh>
          <hemisphereLight args={[colors.silver, colors.deep, 1.65]} />
          {!simplified && <FollowShadow color={colors.silver} />}
          {(simplified ? FLOODLIGHTS.slice(0, 2) : FLOODLIGHTS.slice(1)).map((position, index) => (
            <directionalLight key={index} position={[...position]} color={colors.silver}
              intensity={simplified ? 1.2 : 0.55} />
          ))}
          <group position={pitchOrigin}>
            <Stadium colors={colors} lowQuality={simplified} teamColors={teamColors} perimeter={perimeter}
              crowdDensity={crowdDensity} readCrowdFrame={readCrowdFrame} />
            <Field colors={colors} lowQuality={simplified} ultra={ultra} pattern={pattern} />
            <PlayerMeshes lowQuality={simplified} shadowColor={colors.charcoal}>
              {typeof children === "function" ? children(colors, mobile) : children}
            </PlayerMeshes>
          </group>
        </Canvas>
      )}
    </div>
  );
}
