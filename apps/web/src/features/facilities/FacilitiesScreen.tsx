"use client";

import { useEffect, useRef, useState } from "react";
import { canStartUpgrade, facilityEffect, upgradeCost, upgradeDurationDays } from "@futballion/facilities";
import { FACILITY_LABELS, FACILITY_TYPES, type FacilityType } from "@futballion/shared";
import {
  completeDemoUpgrades,
  constructionProgress,
  createDemo,
  MAX_LEVEL,
  startDemoUpgrade,
  type FacilitiesDemo,
} from "./lib/demo";
import { loadDemo, saveDemo } from "./lib/storage";
import { CampusView } from "./campus/CampusView";

const money = new Intl.NumberFormat("tr-TR");
const facilities: Record<FacilityType, { description: string; icon: string }> = {
  stadium: {
    description: "Kapasiteyi artırarak daha fazla bilet geliri sağlar.",
    icon: "M3 10v8c0 2 18 2 18 0v-8M3 10c0-2 18-2 18 0s-18 2-18 0ZM8 12v7m8-7v7M9 8V4h6v4",
  },
  trainingGround: {
    description: "Oyuncuların antrenmanda daha hızlı gelişmesini sağlar.",
    icon: "M3 5h18v14H3zM12 5v14m-9-9h3v4H3m18-4h-3v4h3M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  },
  physioClinic: {
    description: "Sakatlanan oyuncuların sahaya daha çabuk dönmesini sağlar.",
    icon: "M4 7h16a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1ZM8 7V4h8v3m-4 3v6m-3-3h6",
  },
  fitnessCenter: {
    description: "Maçlar arasında oyuncuların kondisyonunu daha hızlı yeniler.",
    icon: "M3 10v4m3-7v10m3-8v6m0-3h6m0-3v6m3-8v10m3-7v4",
  },
  fanShop: {
    description: "Forma ve kulüp ürünlerinin satışından ek gelir sağlar.",
    icon: "M3 9l2-5h14l2 5v2H3V9Zm2 2v9h14v-9m-9 9v-5h4v5M9 4l-1 7m7-7 1 7",
  },
  youthAcademy: {
    description: "Altyapıda genç oyuncular yetiştirmek için kullanılır.",
    icon: "m2 9 10-5 10 5-10 5-10-5Zm4 2v5c3 3 9 3 12 0v-5m4-2v7",
  },
};

export function FacilitiesScreen() {
  const demo = useRef<FacilitiesDemo | null>(null);
  const [view, setView] = useState<{ demo: FacilitiesDemo; now: Date } | null>(null);
  const [selected, setSelected] = useState<FacilityType | null>(null);

  function select(type: FacilityType) {
    setSelected(type);
    document.getElementById(`tesis-${type}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  useEffect(() => {
    function refresh() {
      const now = new Date();
      const saved = loadDemo() ?? demo.current ?? createDemo();
      const current = completeDemoUpgrades(saved, now);
      if (current !== saved) saveDemo(current);
      demo.current = current;
      setView({ demo: current, now });
    }

    refresh();
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  function upgrade(type: FacilityType) {
    const saved = loadDemo() ?? demo.current;
    if (!saved) return;
    const now = new Date();
    const current = startDemoUpgrade(saved, type, now);
    if (current !== saved) saveDemo(current);
    demo.current = current;
    setView({ demo: current, now });
  }

  return (
    <section className="mx-auto max-w-7xl space-y-6 text-brand-silver">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-extrabold italic">Tesisler</h1>
        {view && (
          <div className="rounded-xl border border-brand-green bg-brand-deep px-4 py-2">
            <p className="text-sm">Demo bütçesi</p>
            <p className="font-display text-lg font-bold text-brand-lime">{money.format(view.demo.budget)} oyun parası</p>
          </div>
        )}
      </header>
      {view && (
        <div className="overflow-hidden rounded-2xl border border-brand-green bg-brand-deep/40 p-2 sm:p-4">
          <CampusView facilities={view.demo.facilities} selected={selected} onSelect={select} />
          <p className="px-2 pb-1 text-center text-xs text-brand-silver/70">
            Bir binaya dokun, o tesisin kartına git. Tesis geliştikçe kampüsteki binası büyür.
          </p>
        </div>
      )}
      {view ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {FACILITY_TYPES.map((type) => (
            <FacilityCard key={type} type={type} demo={view.demo} now={view.now} onUpgrade={upgrade} selected={selected === type} />
          ))}
        </div>
      ) : <p role="status">Tesisler yükleniyor…</p>}
    </section>
  );
}

function FacilityCard({ type, demo, now, onUpgrade, selected }: {
  type: FacilityType;
  selected: boolean;
  demo: FacilitiesDemo;
  now: Date;
  onUpgrade: (type: FacilityType) => void;
}) {
  const { description, icon } = facilities[type];
  const { level, upgradeCompletesAt } = demo.facilities[type];
  const name = FACILITY_LABELS[type];
  const atMax = level === MAX_LEVEL;
  const effect = facilityEffect(type, level);
  const nextEffect = atMax ? null : facilityEffect(type, level + 1);
  const eligibility = canStartUpgrade(demo.facilities, type, demo.budget, now);
  const construction = upgradeCompletesAt ? constructionProgress(level, upgradeCompletesAt, now) : null;

  return (
    <article id={`tesis-${type}`} className={`flex min-w-0 scroll-mt-24 flex-col gap-4 rounded-2xl border bg-brand-deep p-5 ${selected ? "border-brand-lime ring-2 ring-brand-lime/60" : "border-brand-green"}`}>
      <div className="flex items-center gap-3">
        <span className="shrink-0 rounded-xl border border-brand-green bg-brand-charcoal p-2.5">
          <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d={icon} />
          </svg>
        </span>
        <h2 className="font-display text-xl font-bold italic">{name}</h2>
      </div>
      <p className="text-sm">{description}</p>
      <div>
        <p className="mb-2 text-sm font-semibold">Seviye {level} / {MAX_LEVEL}</p>
        <div role="meter" aria-label={`${name} seviyesi`} aria-valuemin={1} aria-valuemax={MAX_LEVEL}
          aria-valuenow={level} className="grid grid-cols-10 gap-1">
          {Array.from({ length: MAX_LEVEL }, (_, index) => (
            <span key={index} className={`h-2 rounded-sm ${index < level ? "bg-brand-lime" : "bg-brand-charcoal"}`} />
          ))}
        </div>
      </div>
      <dl className="space-y-2 rounded-xl bg-brand-charcoal p-3 text-sm">
        <div>
          <dt>{effect.label}</dt>
          <dd className="font-semibold">
            {effect.value}{nextEffect && <> <span aria-label="sonraki seviyede">→</span> {nextEffect.value}</>}
          </dd>
        </div>
        {!atMax && (
          <div className="grid grid-cols-2 gap-2">
            <div><dt>Maliyet</dt><dd>{money.format(upgradeCost(type, level + 1))} oyun parası</dd></div>
            <div><dt>Süre</dt><dd>{upgradeDurationDays(level + 1)} gün</dd></div>
          </div>
        )}
      </dl>
      <div className="mt-auto space-y-2">
        {construction ? (
          <div className="space-y-2 text-sm">
            <p className="flex flex-wrap justify-between gap-1"><span>İnşaat sürüyor</span><span>Kalan {construction.remaining}</span></p>
            <div role="progressbar" aria-label={`${name} inşaat ilerlemesi`} aria-valuenow={construction.percent}
              className="h-2 overflow-hidden rounded-full bg-brand-charcoal">
              <div className="h-full bg-brand-lime" style={{ width: `${construction.percent}%` }} />
            </div>
          </div>
        ) : !eligibility.ok && <p className="text-sm">{eligibility.reason}</p>}
        <button type="button" aria-label={`${name} tesisini geliştir`} disabled={!eligibility.ok}
          onClick={() => onUpgrade(type)}
          className="w-full rounded-lg border border-brand-green bg-brand-charcoal px-4 py-2 font-semibold
            enabled:hover:bg-brand-lime enabled:hover:text-brand-charcoal focus-visible:outline-brand-lime
            disabled:cursor-not-allowed disabled:opacity-60">
          Geliştir
        </button>
      </div>
    </article>
  );
}
