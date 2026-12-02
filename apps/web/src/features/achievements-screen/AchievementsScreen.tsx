"use client";

import type { AchievementRarity } from "@futballion/achievements";
import Link from "next/link";
import { useEffect, useState } from "react";
import { loadDemo } from "@/features/facilities/lib/storage";
import { LoadingStatus } from "@/features/season/LoadingStatus";
import { useSeason } from "@/features/season/useSeason";
import { AchievementIcon } from "./icons";
import { achievementSummary, evaluateSeason, type AchievementView } from "./lib/context";

/**
 * Nadirlik çerçeveleri. Bronz marka paletinde yok (docs/BRAND.md); bronz için marka yeşili kullanılıyor.
 */
const RARITY_STYLE: Record<AchievementRarity, { frame: string; icon: string; label: string }> = {
  altın: { frame: "border-brand-gold", icon: "text-brand-gold border-brand-gold/60", label: "Altın" },
  gümüş: { frame: "border-brand-silver", icon: "text-brand-silver border-brand-silver/60", label: "Gümüş" },
  bronz: { frame: "border-brand-green", icon: "text-brand-lime border-brand-green", label: "Bronz" },
};

function AchievementCard({ a }: { a: AchievementView }) {
  const style = RARITY_STYLE[a.rarity];
  return (
    <li
      className={`relative flex gap-3 rounded-2xl border-2 bg-brand-deep/40 p-4 ${
        a.earned ? `${style.frame} shadow-lg shadow-brand-charcoal/60` : "border-brand-green/30 opacity-50"
      }`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${a.earned ? style.icon : "border-brand-green/40 text-brand-silver/60"}`}
      >
        <AchievementIcon name={a.icon} />
      </span>
      <div className="min-w-0">
        <p className="font-display font-bold italic text-white">{a.name}</p>
        <p className="mt-0.5 text-xs text-brand-silver">{a.description}</p>
        <p className="mt-1.5 text-[0.625rem] font-bold uppercase tracking-widest text-brand-silver/70">
          {style.label} · {a.earned ? "Kazanıldı" : "Kilitli"}
        </p>
      </div>
      {!a.earned && (
        <span className="absolute top-3 right-3 text-brand-silver/70" title="Kilitli">
          <AchievementIcon name="lock" className="h-4 w-4" />
        </span>
      )}
    </li>
  );
}

export function AchievementsScreen() {
  const { season, loading } = useSeason();
  const [facilities, setFacilities] = useState<ReturnType<typeof loadDemo>>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan tek seferlik yükleme
    setFacilities(loadDemo());
  }, []);

  if (loading) return <LoadingStatus label="Rozetler" />;

  if (!season) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-white">Rozetler</h1>
        <p className="mt-3 text-brand-silver">Rozet kazanmak için önce kulübünü kur.</p>
        <Link
          href="/kulup-kur"
          className="mt-6 inline-block -skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal"
        >
          Kulübünü kur
        </Link>
      </section>
    );
  }

  const views = evaluateSeason(season, facilities?.facilities ?? {});
  const summary = achievementSummary(views);
  const sorted = [...views.filter((v) => v.earned), ...views.filter((v) => !v.earned)];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <h1 className="font-display text-3xl font-extrabold italic text-white">Rozetler</h1>

      <section className="rounded-2xl border border-brand-green/50 bg-brand-deep/40 p-4" aria-label="Rozet ilerlemesi">
        <p className="flex items-baseline justify-between gap-3 text-sm text-brand-silver">
          <span className="font-display text-lg font-bold italic text-white">{summary.text}</span>
          <span className="font-mono text-brand-lime">%{summary.percent}</span>
        </p>
        <div
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-brand-charcoal"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={summary.total}
          aria-valuenow={summary.earned}
          aria-label="Kazanılan rozetler"
        >
          <div className="h-full rounded-full bg-brand-lime" style={{ width: `${summary.percent}%` }} />
        </div>
      </section>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((a) => (
          <AchievementCard key={a.id} a={a} />
        ))}
      </ul>
    </div>
  );
}
