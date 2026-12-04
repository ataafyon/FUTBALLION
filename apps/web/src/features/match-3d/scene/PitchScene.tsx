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
import { StadiumLighting } from "../stadium/lighting/StadiumLighting";
import { matchVisualSeed, weatherFor, type Lighting } from "../stadium/lighting/environment";
import { StadiumScoreboard, type ScoreboardProps } from "../stadium/scoreboard/StadiumScoreboard";
import { pitchOrigin } from "./geometry";
import { PlayerMeshes } from "./PlayerMeshes";
import { Stadium } from "./Stadium";
import { FrameCap } from "../quality/FrameCap";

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

const lightLabels = {
  day: "Gündüz", evening: "Akşam", night: "Gece",
} satisfies Record<Lighting, string>;

export function PitchScene({ children, lowQuality, ultra = false, openRoof = false, pattern, teamColors, perimeter,
  crowdDensity, readCrowdFrame, lighting = "night", matchId, scoreboard, rainEnabled = false, animate = children != null, maxFps, className = "aspect-[16/10] w-full" }: {
  children?: ReactNode | ((colors: SceneColors, mobile: boolean) => ReactNode);
  lowQuality?: boolean;
  ultra?: boolean;
  openRoof?: boolean;
  pattern?: MowingPattern;
  teamColors?: readonly [string, string];
  perimeter?: PerimeterConfig;
  crowdDensity?: CrowdDensity;
  readCrowdFrame?: () => CrowdFrame;
  lighting?: Lighting;
  matchId?: string;
  rainEnabled?: boolean;
  scoreboard?: ScoreboardProps;
  animate?: boolean;
  /** GEL-12: pil tasarrufu → saniyede en çok bu kadar kare. */
  maxFps?: number;
  className?: string;
}) {
  const mobile = useSyncExternalStore(subscribeToMobile, isMobile, getServerQuality);
  const portrait = useSyncExternalStore(subscribeToPortrait, isPortraitPhone, getServerPortrait);
  const simplified = lowQuality ?? mobile;
  const weather = matchId ? weatherFor(matchId) : "clear";
  const rainSeed = weather === "rain" && rainEnabled && !simplified && matchId ? matchVisualSeed(matchId) : undefined;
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
    <div ref={container} role="img" aria-label={`${lightLabels[lighting]} ışığında üç boyutlu futbol sahası`}
      className={className + " overflow-hidden rounded-xl bg-brand-charcoal"}>
      {colors && (
        <Canvas camera={{ position: [...BROADCAST_POSITION], fov: BROADCAST_FOV, near: 1, far: 300 }}
          dpr={pitchPixelRatio(window.devicePixelRatio, mobile, simplified)}
          gl={{ antialias: true }}
          shadows={simplified ? false : { type: PCFSoftShadowMap }}
          frameloop={animate ? (maxFps ? "never" : "always") : "demand"}
          onCreated={({ camera, gl }) => {
            camera.lookAt(0, 0, 0);
            gl.toneMapping = ACESFilmicToneMapping;
            gl.outputColorSpace = SRGBColorSpace;
          }}
          fallback={<p className="p-4 text-brand-silver">Cihazınız üç boyutlu sahayı desteklemiyor.</p>}>
          {animate && maxFps && <FrameCap fps={maxFps} />}
          <CameraLens portrait={portrait} />
          <StadiumLighting colors={colors} lighting={lighting} weather={weather} lowQuality={simplified} rainSeed={rainSeed} />
          <mesh position={[0, -0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[600, 600]} />
            <meshBasicMaterial color={colors.charcoal} />
          </mesh>
          <group position={pitchOrigin}>
            <Stadium openRoof={openRoof} colors={colors} lowQuality={simplified} teamColors={teamColors} perimeter={perimeter}
              crowdDensity={crowdDensity} readCrowdFrame={readCrowdFrame} />
            {scoreboard && <StadiumScoreboard colors={colors} {...scoreboard} />}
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
