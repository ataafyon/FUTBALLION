"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { headerLift, poseFor, type AnimationKind } from "@/features/match-3d/animation";
import { DEFAULT_KIT } from "@/features/match-3d/character/config";
import { IDLE_ELBOW } from "@/features/match-3d/character/dims";
import { CharacterBatch, type CharacterActor } from "@/features/match-3d/character/CharacterBatch";
import type { FigurePlacement } from "@/features/match-3d/figure/batches";

const roles = [
  { value: "player", label: "Oyuncu" },
  { value: "goalkeeper", label: "Kaleci" },
  { value: "captain", label: "Kaptan" },
  { value: "referee", label: "Hakem" },
  { value: "coach", label: "Antrenör" },
] as const;
type Role = (typeof roles)[number]["value"];
const animations = [
  ["idle", "Duruş"], ["walk", "Yürüyüş"], ["run", "Koşu"], ["shot", "Şut"],
  ["header", "Kafa vuruşu"], ["save", "Kurtarış"], ["show_card", "Kart gösterme"],
] as const;
const selectClass = "rounded-lg border border-brand-green bg-brand-charcoal px-2 py-1.5 text-brand-silver";

const angles = ["Ön", "3/4 ön", "Sağ", "3/4 arka", "Arka", "Sol"] as const;
const azimuths = [0, -Math.PI / 4, -Math.PI / 2, -3 * Math.PI / 4, Math.PI, Math.PI / 2];

function PreviewAngle({ azimuth }: { azimuth: number }) {
  const { camera, invalidate } = useThree();
  useLayoutEffect(() => {
    camera.position.set(3.2 * Math.sin(azimuth), 1.16, 3.2 * Math.cos(azimuth));
    camera.lookAt(0, 0.9, 0);
    invalidate();
  }, [azimuth, camera, invalidate]);
  return null;
}

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeToMotion(listener: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
const readReducedMotion = () => window.matchMedia(motionQuery).matches;

function Preview({ actors, animation }: { actors: readonly CharacterActor[]; animation: AnimationKind }) {
  const placements = useRef<FigurePlacement[]>([{ x: 0, y: 0, z: 0, yaw: 0 }]);
  const previous = useRef<{ animation: AnimationKind; started: number }>(null);
  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    if (previous.current?.animation !== animation) {
      previous.current = { animation, started: now };
    } else if (animation === "idle") return;
    const cycle = animation === "run" ? 0.7 : animation === "walk" ? 1 : 1.6;
    const seconds = (now - previous.current.started) % cycle;
    const pose = poseFor(animation, seconds / cycle, 1);
    placements.current[0].y = animation === "header" ? headerLift((seconds - cycle * 0.49) * 1000) : 0;
    const elbows = animation === "idle" ? { elbowL: IDLE_ELBOW, elbowR: IDLE_ELBOW } : {};
    placements.current[0].pose = { ...pose, ...elbows, hipL: -pose.hipL, hipR: -pose.hipR, head: pose.headTilt };
  }, -2);
  return <CharacterBatch actors={actors} readPlacements={() => placements.current} />;
}

export function FigureDemo() {
  const [role, setRole] = useState<Role>("player");
  const [animation, setAnimation] = useState<AnimationKind>("idle");
  const [colorOverride, setColor] = useState<string>();
  const color = colorOverride ?? (role === "goalkeeper" ? "#ed761f" : DEFAULT_KIT.primary);
  const [secondary, setSecondary] = useState<string>();
  const shorts = secondary ?? (role === "goalkeeper" ? "#d96517" : DEFAULT_KIT.secondary);
  const [angle, setAngle] = useState({ index: 1, revision: 0 });
  const [rotationOverride, setRotationOverride] = useState<boolean>();
  const prefersReducedMotion = useSyncExternalStore(subscribeToMotion, readReducedMotion, () => true);
  const rotating = rotationOverride ?? !prefersReducedMotion;
  const actors = useMemo<CharacterActor[]>(() => [{
    id: role, role: role === "goalkeeper" || role === "referee" ? role : "player", characterRole: role,
    color, secondary: shorts, neutralBody: true,
    number: role === "goalkeeper" ? 1 : role === "player" || role === "captain" ? 10 : undefined,
    pattern: role === "player" || role === "captain" ? "vertical_stripes" : "solid",
  }], [role, color, shorts]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Figür türü">
          {roles.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={role === value} onClick={() => setRole(value)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${role === value ? "bg-brand-lime text-brand-charcoal" : "bg-brand-deep text-brand-silver hover:bg-brand-green"}`}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setRotationOverride(!rotating)}
          className="rounded-lg bg-brand-deep px-3 py-2 text-sm font-semibold hover:bg-brand-green">
          {rotating ? "Dönüşü durdur" : "Döndür"}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="inline-flex items-center gap-1">Forma <input type="color" value={color} disabled={role === "referee" || role === "coach"}
          onChange={(e) => setColor(e.target.value)} /></label>
        <label className="inline-flex items-center gap-1">Şort <input type="color" value={shorts} disabled={role === "referee" || role === "coach"}
          onChange={(e) => setSecondary(e.target.value)} /></label>
        <div className="flex items-center gap-1"><label htmlFor="figure-animation">Animasyon</label> <select id="figure-animation" className={selectClass} value={animation} onChange={(e) =>
          setAnimation(animations.find(([value]) => value === e.target.value)?.[0] ?? "idle")}>
          {animations.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></div>
      </div>
      <div role="group" aria-label="Kamera açısı" className="flex flex-wrap gap-2">
        {angles.map((label, index) => <button type="button" key={label}
          className="rounded-lg bg-brand-deep px-3 py-1 text-sm text-brand-silver hover:bg-brand-green"
          onClick={() => { setRotationOverride(false); setAngle({ index, revision: angle.revision + 1 }); }}>
          {label}
        </button>)}
      </div>
      <div data-testid="figure-preview" className="h-[min(60vh,32rem)] min-h-64 overflow-hidden rounded-xl border border-brand-green bg-brand-charcoal">
        <Canvas aria-label="Döndürülebilir üç boyutlu oyuncu figürü"
          camera={{ position: [-2.26, 1.16, 2.26], fov: 37 }} dpr={[1, 1.5]}
          frameloop={rotating || animation !== "idle" ? "always" : "demand"}
          fallback={<p className="p-4">Bu tarayıcı üç boyutlu görünümü desteklemiyor.</p>}>
          <hemisphereLight args={["#eef4ff", "#737d69", 1.55]} />
          <directionalLight position={[-3, 5, 4]} intensity={2.15} />
          <directionalLight position={[2, 2, -4]} intensity={1.05} />
          <Preview actors={actors} animation={animation} />
          <OrbitControls target={[0, 0.9, 0]} autoRotate={rotating} autoRotateSpeed={2}
            enablePan={false} minDistance={2.2} maxDistance={5} minPolarAngle={Math.PI / 3} maxPolarAngle={Math.PI / 2} />
          <PreviewAngle key={angle.revision} azimuth={azimuths[angle.index]!} />
        </Canvas>
      </div>
    </>
  );
}
