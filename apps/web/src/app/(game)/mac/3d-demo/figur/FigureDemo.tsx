"use client";

import { kitColors, numberColor } from "@futballion/kits";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { headerLift, poseFor, type AnimationKind } from "@/features/match-3d/animation";
import { CharacterBatch, type CharacterActor } from "@/features/match-3d/character/CharacterBatch";
import type { CharacterRole } from "@/features/match-3d/character/config";
import { DEFAULT_KIT_DESIGN, KIT_PATTERNS, PATTERN_LABELS, type KitPattern } from "@/features/match-3d/character/kit";
import type { FigurePlacement } from "@/features/match-3d/figure/batches";

const roles: { value: CharacterRole; label: string }[] = [
  { value: "player", label: "Oyuncu" },
  { value: "goalkeeper", label: "Kaleci" },
  { value: "captain", label: "Kaptan" },
  { value: "referee", label: "Hakem" },
  { value: "assistantReferee", label: "Yan hakem" },
  { value: "coach", label: "Teknik direktör" },
  { value: "substitute", label: "Yedek" },
  { value: "training", label: "Antrenman" },
];
const animations = [
  ["idle", "Duruş"], ["walk", "Yürüyüş"], ["run", "Koşu"], ["shot", "Şut"],
  ["header", "Kafa vuruşu"], ["save", "Kurtarış"], ["show_card", "Kart gösterme"],
] as const;
const selectClass = "rounded-lg border border-brand-green bg-brand-charcoal px-2 py-1.5 text-brand-silver";

const demoKits = kitColors(DEMO_SCRIPT.home, DEMO_SCRIPT.away);
const forward = DEMO_SCRIPT.players.find(({ side, role }) => side === "home" && role === "FW");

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
    placements.current[0].pose = { ...pose, hipL: -pose.hipL, hipR: -pose.hipR, head: pose.headTilt };
  }, -2);
  return <CharacterBatch actors={actors} readPlacements={() => placements.current} />;
}

export function FigureDemo() {
  const [role, setRole] = useState<CharacterRole>("player");
  const [animation, setAnimation] = useState<AnimationKind>("idle");
  const [pattern, setPattern] = useState<KitPattern>(DEFAULT_KIT_DESIGN.pattern);
  const [primaryOverride, setPrimary] = useState<string>();
  const primary = primaryOverride ?? (role === "goalkeeper" ? demoKits.homeGoalkeeper.color : DEFAULT_KIT_DESIGN.primary);
  const [secondary, setSecondary] = useState(DEFAULT_KIT_DESIGN.secondary);
  const [number, setNumber] = useState(forward?.number ?? 9);
  const [rotationOverride, setRotationOverride] = useState<boolean>();
  const prefersReducedMotion = useSyncExternalStore(subscribeToMotion, readReducedMotion, () => true);
  const rotating = rotationOverride ?? !prefersReducedMotion;
  const referee = role === "referee" || role === "assistantReferee";
  const actors = useMemo<CharacterActor[]>(() => [{
    id: forward?.id ?? "onizleme", name: forward?.name, number,
    role: referee ? "referee" : role === "goalkeeper" ? "goalkeeper" : "player",
    characterRole: role, color: primary, secondary,
    kit: { pattern, numberColor: numberColor(primary), crest: { primary: secondary, secondary: primary } },
  }], [role, referee, primary, secondary, pattern, number]);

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
        <div className="flex items-center gap-1"><label htmlFor="figure-pattern">Desen</label> <select id="figure-pattern" className={selectClass} value={pattern} disabled={referee}
          onChange={(e) => setPattern(KIT_PATTERNS.find((p) => p === e.target.value) ?? "solid")}>
          {KIT_PATTERNS.map((p) => <option key={p} value={p}>{PATTERN_LABELS[p]}</option>)}
        </select></div>
        <label className="inline-flex items-center gap-1">1. renk <input type="color" value={primary} disabled={referee}
          onChange={(e) => setPrimary(e.target.value)} /></label>
        <label className="inline-flex items-center gap-1">2. renk <input type="color" value={secondary} disabled={referee}
          onChange={(e) => setSecondary(e.target.value)} /></label>
        <label className="inline-flex items-center gap-1">Numara <input type="number" min={1} max={99} value={number}
          className={`${selectClass} w-16`} onChange={(e) => setNumber(Math.max(1, Math.min(99, Number(e.target.value) || 1)))} /></label>
        <div className="flex items-center gap-1"><label htmlFor="figure-animation">Animasyon</label> <select id="figure-animation" className={selectClass} value={animation} onChange={(e) =>
          setAnimation(animations.find(([value]) => value === e.target.value)?.[0] ?? "idle")}>
          {animations.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></div>
      </div>
      <div className="h-[min(60vh,32rem)] min-h-64 overflow-hidden rounded-xl border border-brand-green bg-brand-deep">
        <Canvas aria-label="Döndürülebilir üç boyutlu oyuncu figürü"
          camera={{ position: [1.65, 1.55, 2.9], fov: 37 }} dpr={[1, 1.5]}
          frameloop={rotating || animation !== "idle" ? "always" : "demand"}
          fallback={<p className="p-4">Bu tarayıcı üç boyutlu görünümü desteklemiyor.</p>}>
          <ambientLight intensity={1.65} />
          <directionalLight position={[3, 5, 4]} intensity={2} />
          <directionalLight position={[-2, 3, -3]} intensity={1} />
          <Preview actors={actors} animation={animation} />
          <OrbitControls target={[0, 0.95, 0]} autoRotate={rotating} autoRotateSpeed={2}
            enablePan={false} enableZoom={false} minPolarAngle={Math.PI / 3} maxPolarAngle={Math.PI / 2} />
        </Canvas>
      </div>
    </>
  );
}
