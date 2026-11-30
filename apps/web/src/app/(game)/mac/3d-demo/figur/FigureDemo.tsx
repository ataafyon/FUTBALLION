"use client";

import { kitColors } from "@futballion/kits";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { headerLift, poseFor, type AnimationKind } from "@/features/match-3d/animation";
import { FigureBatch } from "@/features/match-3d/figure/MechPlayer";
import type { FigureActor, FigurePlacement } from "@/features/match-3d/figure/batches";
import { HAIR_COLORS, HAIR_STYLES, SKIN_COLORS, type HairStyle, type MechRole } from "@/features/match-3d/figure/model";

const roles: { value: MechRole; label: string }[] = [
  { value: "player", label: "Oyuncu" },
  { value: "goalkeeper", label: "Kaleci" },
  { value: "referee", label: "Hakem" },
];
const animations = [
  ["idle", "Duruş"], ["walk", "Yürüyüş"], ["run", "Koşu"], ["shot", "Şut"],
  ["header", "Kafa vuruşu"], ["save", "Kurtarış"], ["show_card", "Kart gösterme"],
] as const;
const hairstyles = ["Kısa", "Orta", "Çok kısa", "Hacimli"];
const selectClass = "rounded-lg border border-brand-green bg-brand-charcoal px-2 py-1.5 text-brand-silver";

const demoKits = kitColors(DEMO_SCRIPT.home, DEMO_SCRIPT.away);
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
const readReducedMotion = () => window.matchMedia(motionQuery).matches;

function Preview({ actors, animation }: { actors: readonly FigureActor[]; animation: AnimationKind }) {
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
  return <FigureBatch actors={actors} readPlacements={() => placements.current} />;
}

export function FigureDemo() {
  const [role, setRole] = useState<MechRole>("player");
  const [animation, setAnimation] = useState<AnimationKind>("idle");
  const [skin, setSkin] = useState("");
  const [hair, setHair] = useState("");
  const [style, setStyle] = useState<HairStyle>();
  const [colorOverride, setColor] = useState<string>();
  const color = colorOverride ?? (role === "goalkeeper" ? demoKits.homeGoalkeeper.color : DEMO_SCRIPT.home.primaryColor);
  const [secondary, setSecondary] = useState(DEMO_SCRIPT.home.secondaryColor);
  const [rotationOverride, setRotationOverride] = useState<boolean>();
  const prefersReducedMotion = useSyncExternalStore(subscribeToMotion, readReducedMotion, () => true);
  const rotating = rotationOverride ?? !prefersReducedMotion;
  const actors = useMemo<FigureActor[]>(() => [{
    id: fixtures[role]?.id ?? "assistant-referee", role, color, secondary,
    name: fixtures[role]?.name, number: fixtures[role]?.number,
    skin: skin || undefined, hair: hair || undefined, style,
  }], [role, color, secondary, skin, hair, style]);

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
        <div className="flex items-center gap-1"><label htmlFor="figure-skin">Ten</label> <select id="figure-skin" className={selectClass} value={skin} onChange={(e) => setSkin(e.target.value)}>
          <option value="">Varsayılan</option>
          {SKIN_COLORS.map((value, i) => <option key={value} value={value}>Ton {i + 1}</option>)}
        </select></div>
        <div className="flex items-center gap-1"><label htmlFor="figure-hair-style">Saç biçimi</label> <select id="figure-hair-style" className={selectClass} value={style ?? ""} onChange={(e) =>
          setStyle(HAIR_STYLES.find((value) => value === e.target.value))}>
          <option value="">Varsayılan</option>
          {HAIR_STYLES.map((value, i) => <option key={value} value={value}>{hairstyles[i]}</option>)}
        </select></div>
        <div className="flex items-center gap-1"><label htmlFor="figure-hair-color">Saç rengi</label> <select id="figure-hair-color" className={selectClass} value={hair} onChange={(e) => setHair(e.target.value)}>
          <option value="">Varsayılan</option>
          {HAIR_COLORS.map((value, i) => <option key={value} value={value}>{["Siyah", "Koyu kahve", "Kahve", "Sarı", "Kızıl"][i]}</option>)}
        </select></div>
        <label className="inline-flex items-center gap-1">Forma <input type="color" value={color} disabled={role === "referee"}
          onChange={(e) => setColor(e.target.value)} /></label>
        <label className="inline-flex items-center gap-1">Şort <input type="color" value={secondary} disabled={role === "referee"}
          onChange={(e) => setSecondary(e.target.value)} /></label>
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
