"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { facilityEffect } from "@futballion/facilities";
import { FACILITY_LABELS, type FacilityType } from "@futballion/shared";
import { constructionProgress, MAX_LEVEL } from "../lib/demo";
import { CAMPUS_VIEW_BOX, campusAnchor, campusLabel } from "./campus-anchor";
import { boxFaces, facilityTier, flat, points, project, ring } from "./iso";
import styles from "./CampusView.module.css";

// Kulüp kampüsü: her tesis kendi binası; seviye arttıkça bina büyür, yeni parçalar eklenir.
// Kademeler: 1–3, 4–6, 7–9, 10 (bkz. facilityTier). İnşaatta olan tesiste vinç görünür.

type CampusFacilities = Record<FacilityType, { level: number; upgradeCompletesAt: string | null }>;

const C = {
  grassA: "#2f7d3b",
  grassB: "#28703a",
  pitchA: "#3f9b46",
  pitchB: "#378c3f",
  path: "#7d858f",
  wallL: "#b9c2cc",
  wallR: "#8e98a3",
  roof: "#0b3d2e",
  roofEdge: "#1f7a4e",
  standL: "#1f7a4e",
  standR: "#155c3a",
  standTop: "#2a9460",
  window: "#a6ff4d",
  line: "#e9f5ea",
};

// Her tesisin kampüsteki yeri (x, y, genişlik, derinlik).
const PLOTS: Record<FacilityType, [number, number, number, number]> = {
  stadium: [1, 1, 11, 8],
  trainingGround: [14, 1, 9, 6.5],
  youthAcademy: [14, 10, 9, 5],
  physioClinic: [1, 11, 4.5, 4],
  fitnessCenter: [7, 11, 5, 4],
  fanShop: [1, 16.5, 5, 2.8],
};

function Box({ x, y, w, d, z = 0, h, top, left, right, stroke }: {
  x: number; y: number; w: number; d: number; z?: number; h: number;
  top: string; left: string; right: string; stroke?: string;
}) {
  const f = boxFaces(x, y, w, d, z, h);
  const s = stroke ?? "rgb(0 0 0 / 0.25)";
  return (
    <g strokeWidth={0.6} stroke={s} strokeLinejoin="round">
      <polygon points={f.left} fill={left} />
      <polygon points={f.right} fill={right} />
      <polygon points={f.top} fill={top} />
    </g>
  );
}

/** Pencere sıraları: iki ön yüzde her kat için kesik çizgi. */
function Windows({ x, y, w, d, floors, floorH, z = 0, color = C.window }: {
  x: number; y: number; w: number; d: number; floors: number; floorH: number; z?: number; color?: string;
}) {
  const rows: ReactNode[] = [];
  for (let i = 0; i < floors; i++) {
    const zz = z + floorH * (i + 0.5);
    const a = project(x + 0.3, y + d, zz);
    const b = project(x + w - 0.3, y + d, zz);
    const c = project(x + w, y + 0.3, zz);
    const e = project(x + w, y + d - 0.3, zz);
    rows.push(
      <line key={`l${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />,
      <line key={`r${i}`} x1={c.x} y1={c.y} x2={e.x} y2={e.y} />,
    );
  }
  return (
    <g stroke={color} strokeWidth={4} strokeDasharray="5 4" opacity={0.85}>
      {rows}
    </g>
  );
}

function Building({ x, y, w, d, floors, roof = C.roof, children }: {
  x: number; y: number; w: number; d: number; floors: number; roof?: string; children?: ReactNode;
}) {
  const floorH = 0.9;
  const h = floors * floorH;
  return (
    <g>
      <Box x={x} y={y} w={w} d={d} h={h} top={roof} left={C.wallL} right={C.wallR} />
      <Windows x={x} y={y} w={w} d={d} floors={floors} floorH={floorH} />
      <Box x={x + 0.15} y={y + 0.15} w={w - 0.3} d={d - 0.3} z={h} h={0.12} top={C.roofEdge} left={roof} right={roof} />
      {children}
    </g>
  );
}

function Pitch({ x, y, w, d }: { x: number; y: number; w: number; d: number }) {
  const stripes: ReactNode[] = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    stripes.push(<polygon key={i} points={flat(x + (w / n) * i, y, w / n, d)} fill={i % 2 ? C.pitchA : C.pitchB} />);
  }
  const m = 0.35;
  const mid1 = project(x + w / 2, y + m);
  const mid2 = project(x + w / 2, y + d - m);
  return (
    <g>
      {stripes}
      <g fill="none" stroke={C.line} strokeWidth={1.2} opacity={0.9}>
        <polygon points={flat(x + m, y + m, w - 2 * m, d - 2 * m)} />
        <line x1={mid1.x} y1={mid1.y} x2={mid2.x} y2={mid2.y} />
        <polygon points={ring(x + w / 2, y + d / 2, Math.min(w, d) * 0.14)} />
        <polygon points={flat(x + m, y + d / 2 - d * 0.2, w * 0.12, d * 0.4)} />
        <polygon points={flat(x + w - m - w * 0.12, y + d / 2 - d * 0.2, w * 0.12, d * 0.4)} />
      </g>
    </g>
  );
}

function Floodlight({ x, y, h }: { x: number; y: number; h: number }) {
  const b = project(x, y, 0);
  const t = project(x, y, h);
  return (
    <g>
      <line x1={b.x} y1={b.y} x2={t.x} y2={t.y} stroke="#cfd6dd" strokeWidth={2} />
      <rect x={t.x - 6} y={t.y - 5} width={12} height={6} rx={1.5} fill="#f4ffe6" stroke="#cfd6dd" strokeWidth={0.8} />
      <circle cx={t.x} cy={t.y - 2} r={10} fill="#f4ffe6" opacity={0.25} />
    </g>
  );
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const b = project(x, y, 0);
  const t = project(x, y, 0.9 * s);
  return (
    <g>
      <ellipse cx={b.x} cy={b.y} rx={7 * s} ry={3.5 * s} fill="rgb(0 0 0 / 0.25)" />
      <line x1={b.x} y1={b.y} x2={t.x} y2={t.y + 4} stroke="#5b3b22" strokeWidth={2.5 * s} />
      <circle cx={t.x} cy={t.y} r={8 * s} fill="#1d6b33" />
      <circle cx={t.x - 2.5 * s} cy={t.y - 2.5 * s} r={4.5 * s} fill="#2f8f47" />
    </g>
  );
}

function Stadium({ level }: { level: number }) {
  const [x, y, w, d] = PLOTS.stadium;
  const tier = facilityTier(level);
  const h = 0.5 + level * 0.16; // tribün yüksekliği kapasiteyle büyür
  const front = tier >= 2 ? h * 0.55 : 0;
  const t = 1.4; // tribün kalınlığı
  return (
    <g>
      <polygon points={flat(x, y, w, d)} fill="#1c5a2c" />
      {/* arka tribünler */}
      <Box x={x} y={y} w={w} d={t} h={h} top={C.standTop} left={C.standL} right={C.standR} />
      <Box x={x} y={y + t} w={t} d={d - t} h={tier >= 2 ? h : h * 0.6} top={C.standTop} left={C.standL} right={C.standR} />
      <Pitch x={x + t + 0.2} y={y + t + 0.2} w={w - 2 * t - 0.4} d={d - 2 * t - 0.4} />
      {/* ön tribünler (2. kademeden itibaren) */}
      {tier >= 2 && (
        <>
          <Box x={x + w - t} y={y + t} w={t} d={d - 2 * t} h={front} top={C.standTop} left={C.standL} right={C.standR} />
          <Box x={x + t} y={y + d - t} w={w - t} d={t} h={front} top={C.standTop} left={C.standL} right={C.standR} />
        </>
      )}
      {/* çatı (en üst kademe) */}
      {tier >= 4 && (
        <g opacity={0.9}>
          <Box x={x - 0.2} y={y - 0.2} w={w + 0.4} d={t + 0.6} z={h + 0.3} h={0.15} top="#e8eef3" left="#a6ff4d" right="#8fd43f" />
          <Box x={x - 0.2} y={y + t + 0.4} w={t + 0.6} d={d - t - 0.2} z={h + 0.3} h={0.15} top="#e8eef3" left="#a6ff4d" right="#8fd43f" />
        </g>
      )}
      {/* ışık kuleleri (3. kademe) */}
      {tier >= 3 && (
        <>
          <Floodlight x={x - 0.3} y={y - 0.3} h={h + 2.4} />
          <Floodlight x={x + w + 0.3} y={y - 0.3} h={h + 2.4} />
          <Floodlight x={x - 0.3} y={y + d + 0.3} h={h + 2.4} />
          <Floodlight x={x + w + 0.3} y={y + d + 0.3} h={h + 2.4} />
        </>
      )}
    </g>
  );
}

function TrainingGround({ level }: { level: number }) {
  const [x, y] = PLOTS.trainingGround;
  const tier = facilityTier(level);
  return (
    <g>
      <Pitch x={x} y={y} w={4.2} d={6.2} />
      {tier >= 2 ? <Pitch x={x + 4.7} y={y} w={4.2} d={6.2} /> : <polygon points={flat(x + 4.7, y, 4.2, 6.2)} fill="#5c6b3a" opacity={0.6} />}
      {tier >= 3 && (
        <>
          <Floodlight x={x - 0.2} y={y + 6.4} h={2.6} />
          <Floodlight x={x + 9.1} y={y - 0.2} h={2.6} />
        </>
      )}
      {tier >= 4 && <Building x={x + 0.4} y={y + 6.6} w={3.4} d={1.2} floors={1} />}
    </g>
  );
}

function YouthAcademy({ level }: { level: number }) {
  const [x, y] = PLOTS.youthAcademy;
  const tier = facilityTier(level);
  return (
    <g>
      <Pitch x={x + 4.6} y={y + 0.3} w={4.2} d={3.6} />
      <Building x={x} y={y} w={3.6} d={3.6} floors={tier}>
        <Flag x={x + 1.8} y={y + 1.8} z={tier * 0.9 + 0.1} />
      </Building>
      {tier >= 3 && <Building x={x} y={y + 3.9} w={3.6} d={1.1} floors={tier - 1} />}
    </g>
  );
}

function Flag({ x, y, z }: { x: number; y: number; z: number }) {
  const b = project(x, y, z);
  return (
    <g>
      <line x1={b.x} y1={b.y} x2={b.x} y2={b.y - 22} stroke="#e8eef3" strokeWidth={1.5} />
      <polygon points={`${b.x},${b.y - 22} ${b.x + 12},${b.y - 18} ${b.x},${b.y - 14}`} fill="#a6ff4d" />
    </g>
  );
}

function PhysioClinic({ level }: { level: number }) {
  const [x, y, w, d] = PLOTS.physioClinic;
  const tier = facilityTier(level);
  const top = project(x + w / 2, y + d / 2, tier * 0.9 + 0.15);
  return (
    <Building x={x} y={y} w={w} d={d} floors={tier} roof="#e9eef2">
      <g transform={`translate(${top.x} ${top.y}) scale(1 0.55) rotate(45)`}>
        <rect x={-9} y={-3} width={18} height={6} fill="#d93636" />
        <rect x={-3} y={-9} width={6} height={18} fill="#d93636" />
      </g>
    </Building>
  );
}

function FitnessCenter({ level }: { level: number }) {
  const [x, y, w, d] = PLOTS.fitnessCenter;
  const tier = facilityTier(level);
  const ww = tier >= 3 ? w : w - 1.2;
  return (
    <Building x={x} y={y} w={ww} d={d} floors={Math.min(tier, 3)} roof="#16232e">
      {tier >= 4 && (
        <polygon points={flat(x + 0.6, y + 0.6, ww - 1.2, d - 1.2, Math.min(tier, 3) * 0.9 + 0.13)} fill="#4fb8e8" opacity={0.85} />
      )}
    </Building>
  );
}

function FanShop({ level }: { level: number }) {
  const [x, y, , d] = PLOTS.fanShop;
  const tier = facilityTier(level);
  const ww = 2.2 + tier * 0.7;
  const sign = project(x + ww / 2, y + d, tier >= 3 ? 2 : 1.1);
  return (
    <Building x={x} y={y} w={ww} d={d} floors={tier >= 3 ? 2 : 1} roof="#d4af37">
      <g transform={`translate(${sign.x} ${sign.y})`}>
        <rect x={-18} y={-6} width={36} height={11} rx={2} fill="#0e0f14" stroke="#a6ff4d" strokeWidth={1} />
        <text x={0} y={2.5} textAnchor="middle" fontSize={7} fontWeight={800} fontStyle="italic" fill="#a6ff4d">
          MAĞAZA
        </text>
      </g>
    </Building>
  );
}

function Crane({ type }: { type: FacilityType }) {
  const [x, y, w, d] = PLOTS[type];
  const b = project(x + w * 0.8, y + d * 0.2, 0);
  const t = project(x + w * 0.8, y + d * 0.2, 4.2);
  return (
    <g>
      <line x1={b.x} y1={b.y} x2={t.x} y2={t.y} stroke="#f2b400" strokeWidth={3} />
      <line x1={t.x - 34} y1={t.y} x2={t.x + 18} y2={t.y} stroke="#f2b400" strokeWidth={3} />
      <line x1={t.x - 26} y1={t.y} x2={t.x - 26} y2={t.y + 22} stroke="#cfd6dd" strokeWidth={1} />
      <rect x={t.x - 30} y={t.y + 22} width={8} height={6} fill="#cfd6dd" />
      <rect x={t.x + 10} y={t.y - 4} width={9} height={8} fill="#7d858f" />
    </g>
  );
}

const DRAW: Record<FacilityType, (p: { level: number }) => ReactNode> = {
  stadium: Stadium,
  trainingGround: TrainingGround,
  youthAcademy: YouthAcademy,
  physioClinic: PhysioClinic,
  fitnessCenter: FitnessCenter,
  fanShop: FanShop,
};

// Arkadan öne çizim sırası (izometride önde olan sonra çizilir).
const ORDER: FacilityType[] = ["stadium", "trainingGround", "physioClinic", "youthAcademy", "fitnessCenter", "fanShop"];

const TREES: [number, number][] = [
  [0.3, 10.2], [5.9, 10.4], [12.8, 0.4], [13.2, 8.6], [23.6, 8.6], [23.6, 15.6], [0.4, 15.8], [6.6, 15.6],
  [12.6, 15.8], [18, 15.8], [23.5, 0.5], [0.4, 19.6], [7.2, 19.4], [12.4, 19.4], [16.2, 18.6], [21.5, 18.4],
];

function FacilityDrawing({ type, level, footprint }: {
  type: FacilityType;
  level: number;
  footprint: string;
}) {
  const [previous, setPrevious] = useState({ level, animated: false });
  if (previous.level !== level) {
    setPrevious({ level, animated: level > previous.level });
  }

  const Draw = DRAW[type];
  return (
    <g key={level}>
      {previous.animated && (
        <polygon points={footprint} className={styles.glow} fill="currentColor" aria-hidden="true" />
      )}
      <g className={previous.animated ? styles.rise : undefined}>
        <Draw level={level} />
      </g>
    </g>
  );
}

function FacilityBubble({ type, plot, level, deadline, onUpgrade }: {
  type: FacilityType;
  plot: [number, number, number, number];
  level: number;
  deadline: string | null;
  onUpgrade?: () => void;
}) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const { left, top } = campusAnchor(plot, type === "stadium");
  const effect = facilityEffect(type, level);
  return (
    <div className={styles.bubbleLayer} style={{ top }}>
      <div className={styles.bubblePosition} style={{ left: `clamp(var(--half-width), ${left}, 100% - var(--half-width))` }}>
        <div className="space-y-1 rounded-2xl border border-brand-green bg-brand-deep p-3 text-sm text-brand-silver">
          <h2 className="font-display font-bold">{FACILITY_LABELS[type]}</h2>
          <p>Seviye {level}</p>
          <p>{effect.label} · {effect.value}</p>
          {deadline && (
            <p className="tabular-nums text-brand-lime">
              İnşaat · Kalan <span role="timer">{now ? constructionProgress(level, deadline, now).remaining : "…"}</span>
            </p>
          )}
          <button type="button" disabled={!onUpgrade || Boolean(deadline) || level >= MAX_LEVEL}
            onClick={onUpgrade}
            className="mt-1 w-full rounded-lg bg-brand-lime px-3 py-2 font-semibold text-brand-charcoal focus-visible:outline-brand-lime disabled:opacity-50">
            Geliştir
          </button>
        </div>
      </div>
    </div>
  );
}

export function CampusView({
  facilities,
  onSelect,
}: {
  facilities: CampusFacilities;
  selected?: FacilityType | null;
  onSelect?: (type: FacilityType) => void;
}) {
  const [open, setOpen] = useState<FacilityType | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<SVGGElement | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const focusBubble = useRef(false);
  const bubbleId = useId();
  const lightId = useId();

  useEffect(() => {
    if (!open) return;
    if (focusBubble.current) bubble.current?.focus({ preventScroll: true });
    function dismissOutside(event: PointerEvent) {
      if (!(event.target instanceof Element)) return;
      if (bubble.current?.contains(event.target)) return;
      const building = event.target.closest("[data-campus-building]");
      if (!building || !container.current?.contains(building)) setOpen(null);
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(null);
      if (container.current?.contains(document.activeElement)) trigger.current?.focus();
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [open]);

  function select(type: FacilityType, element: SVGGElement, keyboard: boolean) {
    trigger.current = element;
    focusBubble.current = keyboard;
    setOpen((current) => current === type ? null : type);
  }

  const levels = Object.values(facilities).map((f) => f.level);
  const avg = levels.reduce((a, b) => a + b, 0) / levels.length;
  const treeCount = Math.min(TREES.length, 5 + Math.round(avg * 1.2));
  const cars = Math.min(12, facilities.stadium.level + 1);

  return (
    <div ref={container} className={open ? "pt-44" : undefined}>
      <div className={styles.canvas}>
        <svg viewBox={CAMPUS_VIEW_BOX.join(" ")} className="block h-auto w-full select-none" role="group" aria-label="Kulüp kampüsü">
          <defs>
            <radialGradient id={lightId} cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#a6ff4d" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#a6ff4d" stopOpacity={0} />
            </radialGradient>
          </defs>
          <ellipse cx={40} cy={250} rx={460} ry={250} fill={`url(#${lightId})`} />

          {/* zemin */}
          <polygon points={points([0, 0, -0.6], [24, 0, -0.6], [24, 20, -0.6], [0, 20, -0.6])} fill="#173d22" />
          <polygon points={points([0, 20, -0.6], [24, 20, -0.6], [24, 20, 0], [0, 20, 0])} fill="#3a2a1c" />
          <polygon points={points([24, 0, -0.6], [24, 20, -0.6], [24, 20, 0], [24, 0, 0])} fill="#2b1f15" />
          {Array.from({ length: 12 }, (_, i) => (
            <polygon key={i} points={flat(i * 2, 0, 2, 20)} fill={i % 2 ? C.grassA : C.grassB} />
          ))}

          {/* yollar ve otopark */}
          <polygon points={flat(0, 9.4, 24, 1)} fill={C.path} />
          <polygon points={flat(12.4, 0, 1, 20)} fill={C.path} />
          <polygon points={flat(13.4, 16, 9.6, 3.4)} fill="#4b525a" />
          {Array.from({ length: cars }, (_, i) => {
            const cx = 13.9 + (i % 6) * 1.55;
            const cy = 16.4 + Math.floor(i / 6) * 1.6;
            const colors = ["#d93636", "#e8eef3", "#4fb8e8", "#d4af37", "#0e0f14", "#a6ff4d"];
            return <Box key={i} x={cx} y={cy} w={0.7} d={1.1} h={0.35} top={colors[i % 6]} left="#2a2f35" right="#1d2126" />;
          })}

          {TREES.slice(0, treeCount).map(([tx, ty]) => (
            <Tree key={`${tx}-${ty}`} x={tx} y={ty} s={0.9} />
          ))}

          {ORDER.map((type) => {
            const { level, upgradeCompletesAt } = facilities[type];
            const [x, y, w, d] = PLOTS[type];
            const label = campusLabel(PLOTS[type], type === "stadium");
            const active = open === type;
            const footprint = flat(x - 0.3, y - 0.3, w + 0.6, d + 0.6);
            return (
              <g
                key={type}
                role="button"
                data-campus-building=""
                tabIndex={0}
                aria-label={`${FACILITY_LABELS[type]}, seviye ${level}`}
                aria-expanded={active}
                aria-controls={active ? bubbleId : undefined}
                onClick={(event) => select(type, event.currentTarget, false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    select(type, e.currentTarget, true);
                  }
                }}
                className="cursor-pointer outline-none [&:focus-visible_.etiket]:stroke-brand-silver"
              >
                {active && <polygon points={footprint} fill="var(--color-brand-lime)" opacity={0.25} />}
                <FacilityDrawing type={type} level={level} footprint={footprint} />
                {upgradeCompletesAt && <Crane type={type} />}
                <g transform={`translate(${label.x} ${label.y}) scale(1.5)`}>
                  <rect
                    className="etiket"
                    x={-17}
                    y={-11}
                    width={34}
                    height={20}
                    rx={5}
                    fill={active ? "#a6ff4d" : "rgb(14 15 20 / 0.85)"}
                    stroke="#a6ff4d"
                    strokeWidth={1.5}
                  />
                  <text x={0} y={3.5} textAnchor="middle" fontSize={11} fontWeight={800} fill={active ? "#0e0f14" : "#a6ff4d"}>
                    {upgradeCompletesAt ? "🏗" : level}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
        {open && (
          <div id={bubbleId} ref={bubble} tabIndex={-1} role="group" aria-label={FACILITY_LABELS[open]}>
            <FacilityBubble type={open} plot={PLOTS[open]} level={facilities[open].level}
              deadline={facilities[open].upgradeCompletesAt}
              onUpgrade={onSelect && (() => {
                setOpen(null);
                onSelect(open);
                document.getElementById(`tesis-${open}`)?.querySelector("button")?.focus({ preventScroll: true });
              })} />
          </div>
        )}
      </div>
    </div>
  );
}
