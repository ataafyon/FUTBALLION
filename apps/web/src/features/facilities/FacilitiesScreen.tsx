"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { canStartUpgrade, facilityEffect, upgradeCost, upgradeDurationDays } from "@futballion/facilities";
import { FACILITY_LABELS, FACILITY_TYPES, type FacilityType } from "@futballion/shared";
import { FACILITY_MAX_LEVEL as MAX_LEVEL } from "@futballion/shared";
import { constructionProgress } from "./lib/progress";
import { currentFacilities } from "./lib/current";
import { startFacilityUpgrade } from "./lib/actions";
import type { RemoteFacilities } from "./lib/load-remote";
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

export function FacilitiesScreen({ remote, upgradeAction = startFacilityUpgrade }: {
  remote: RemoteFacilities | null;
  upgradeAction?: (type: FacilityType) => ReturnType<typeof startFacilityUpgrade>;
}) {
  const [clock, setClock] = useState<{ base: number; elapsed: number }>();
  const [selected, setSelected] = useState<FacilityType | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const base = remote?.serverNowMs;
  const hasConstruction = remote && Object.values(remote.facilities)
    .some(({ upgradeCompletesAt }) => upgradeCompletesAt !== null);

  useEffect(() => {
    if (base === undefined || !hasConstruction) return;
    const startedAt = performance.now();
    const timer = window.setInterval(() => setClock({ base, elapsed: performance.now() - startedAt }), 1000);
    return () => window.clearInterval(timer);
  }, [base, hasConstruction]);

  function select(type: FacilityType) {
    setSelected(type);
    document.getElementById(`tesis-${type}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function upgrade(type: FacilityType) {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await upgradeAction(type);
        if (!result.ok) setError(result.error);
      } catch {
        setError("İnşaat başlatılamadı.");
      }
    });
  }

  const now = remote ? new Date(remote.serverNowMs + (clock?.base === base ? clock?.elapsed ?? 0 : 0)) : null;
  const state = remote && now ? currentFacilities(remote.facilities, now) : null;
  const available = remote ? remote.budget - remote.blocked : 0;

  return (
    <section className="mx-auto max-w-7xl space-y-6 text-brand-silver">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-extrabold italic">Tesisler</h1>
        {remote && (
          <dl className="flex flex-wrap gap-4 rounded-xl border border-brand-green bg-brand-deep px-4 py-2 text-sm">
            <div><dt>Bütçe</dt><dd className="font-display text-lg font-extrabold tabular-nums">{money.format(remote.budget)} AS</dd></div>
            <div><dt>Bloke</dt><dd className="font-display text-lg font-extrabold tabular-nums">{money.format(remote.blocked)} AS</dd></div>
            <div><dt>Kullanılabilir</dt><dd className="font-display text-lg font-extrabold tabular-nums">{money.format(available)} AS</dd></div>
          </dl>
        )}
      </header>
      {state && (
        <div className="overflow-hidden rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Kampüs</h2>
          <CampusView facilities={state} selected={selected} onSelect={select} />
        </div>
      )}
      <FacilityError error={error} />
      {state && now ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {FACILITY_TYPES.map((type) => (
            <FacilityCard key={type} type={type} state={state} available={available} now={now} pending={pending} onUpgrade={upgrade} selected={selected === type} />
          ))}
        </div>
      ) : <p><Link href="/dunya" className="text-brand-lime underline">Tesisler için bir dünyaya katıl.</Link></p>}
    </section>
  );
}

export function FacilityError({ error }: { error?: string }) {
  return error ? <p role="alert">{error}</p> : null;
}

function FacilityCard({ type, state, available, now, onUpgrade, selected, pending }: {
  type: FacilityType;
  selected: boolean;
  state: RemoteFacilities["facilities"];
  available: number;
  pending: boolean;
  now: Date;
  onUpgrade: (type: FacilityType) => void;
}) {
  const { description, icon } = facilities[type];
  const { level, upgradeCompletesAt } = state[type];
  const name = FACILITY_LABELS[type];
  const atMax = level === MAX_LEVEL;
  const effect = facilityEffect(type, level);
  const nextEffect = atMax ? null : facilityEffect(type, level + 1);
  const eligibility = canStartUpgrade(state, type, available, now);
  const construction = upgradeCompletesAt ? constructionProgress(level, upgradeCompletesAt, now) : null;

  return (
    <article id={`tesis-${type}`} className={`flex min-w-0 scroll-mt-24 flex-col gap-4 rounded-2xl border bg-brand-charcoal/75 p-4 shadow-xl backdrop-blur-sm ${selected ? "border-brand-lime ring-2 ring-brand-lime/60" : "border-brand-green/40 ring-1 ring-brand-green/20"}`}>
      <div className="flex items-center gap-3">
        <span className="shrink-0 rounded-xl border border-brand-green bg-brand-charcoal p-2.5">
          <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d={icon} />
          </svg>
        </span>
        <h2 className="flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">{name}</h2>
      </div>
      <p className="text-sm">{description}</p>
      <div>
        <p className="mb-2 text-sm font-semibold">Seviye <strong className="font-display text-lg font-extrabold tabular-nums">{level}</strong> / {MAX_LEVEL}</p>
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
            <div><dt>Maliyet</dt><dd className="font-display text-lg font-extrabold tabular-nums">{money.format(upgradeCost(type, level + 1))} AS</dd></div>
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
        <button type="button" aria-label={`${name} tesisini geliştir`} disabled={pending || !eligibility.ok}
          onClick={() => onUpgrade(type)}
          className="w-full rounded-lg border border-brand-green bg-brand-charcoal px-4 py-2 font-semibold
            enabled:hover:bg-brand-green/30 focus-visible:outline-brand-lime disabled:cursor-not-allowed disabled:opacity-60">
          Geliştir
        </button>
      </div>
    </article>
  );
}
