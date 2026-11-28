
"use client";

import { DEMO_SCRIPT } from "@futballion/match-script";
import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useState, useSyncExternalStore } from "react";
import { MechPlayer, type MechPose, type MechRole } from "@/features/match-3d/figure/MechPlayer";

const roles: { value: MechRole; label: string }[] = [
  { value: "player", label: "Oyuncu" },
  { value: "goalkeeper", label: "Kaleci" },
  { value: "referee", label: "Hakem" },
];

const poses: Record<MechRole, Partial<MechPose>> = {
  player: { torsoLean: 0.12, shoulderL: -0.24, elbowL: -0.46, shoulderR: 0.18, elbowR: -0.25, hipL: -0.18, kneeL: 0.22 },
  goalkeeper: { torsoLean: 0.1, shoulderL: -0.56, elbowL: -0.5, shoulderR: -0.56, elbowR: -0.5 },
  referee: { shoulderR: -0.38, elbowR: -0.95 },
};

const fixtures = {
  player: DEMO_SCRIPT.players.find(({ side, role }) => side === "home" && role === "FW"),
  goalkeeper: DEMO_SCRIPT.players.find(({ side, role }) => side === "home" && role === "GK"),
  referee: undefined,
};

const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(listener: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function readReducedMotion() {
  return window.matchMedia(motionQuery).matches;
}

export function FigureDemo() {
  const [role, setRole] = useState<MechRole>("player");
  const [rotationOverride, setRotationOverride] = useState<boolean>();
  const prefersReducedMotion = useSyncExternalStore(subscribeToMotion, readReducedMotion, () => true);
  const rotating = rotationOverride ?? !prefersReducedMotion;
  const { primaryColor, secondaryColor } = DEMO_SCRIPT.home;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Figür türü">
          {roles.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={role === value}
              onClick={() => setRole(value)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${role === value ? "bg-brand-lime text-brand-charcoal" : "bg-brand-deep text-brand-silver hover:bg-brand-green"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setRotationOverride(!rotating)}
          className="rounded-lg bg-brand-deep px-3 py-2 text-sm font-semibold hover:bg-brand-green"
        >
          {rotating ? "Dönüşü durdur" : "Döndür"}
        </button>
      </div>
      <div className="h-[min(60vh,32rem)] min-h-64 overflow-hidden rounded-xl border border-brand-green bg-brand-deep">
        <Canvas
          aria-label="Döndürülebilir üç boyutlu mekanik figür"
          camera={{ position: [2.75, 1.8, 3.65], fov: 37 }}
          dpr={[1, 1.5]}
          frameloop={rotating ? "always" : "demand"}
          fallback={<p className="p-4">Bu tarayıcı üç boyutlu görünümü desteklemiyor.</p>}
        >
          <ambientLight intensity={1.6} />
          <directionalLight position={[3, 5, 4]} intensity={2} />
          <MechPlayer role={role} color={primaryColor} secondary={secondaryColor} number={fixtures[role]?.number} pose={poses[role]} />
          <OrbitControls
            target={[0, 0.98, 0]}
            autoRotate={rotating}
            autoRotateSpeed={2}
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 3}
            maxPolarAngle={Math.PI / 2}
          />
        </Canvas>
      </div>
    </>
  );
}
