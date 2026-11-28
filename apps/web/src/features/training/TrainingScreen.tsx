"use client";

import { ATTRIBUTE_GROUPS } from "@futballion/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { loadClub, type SavedClub } from "@/features/team-builder/lib/storage";
import {
  AGE_BAND_LABELS,
  ageBandSummary,
  DEFAULT_SETTINGS,
  FOCUS_DESCRIPTIONS,
  FOCUSES,
  formatChange,
  INTENSITIES,
  PREVIEW_SESSIONS,
  previewSquad,
  TRAINING_GROUND_LEVEL,
  type TrainingSettings,
} from "./lib/preview";
import { loadTrainingSettings, saveTrainingSettings } from "./lib/storage";

function OptionCard({
  selected,
  onSelect,
  label,
  description,
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`rounded-xl border p-3 text-left transition ${
        selected ? "border-brand-lime bg-brand-lime/10" : "border-brand-green/50 bg-brand-deep/30 hover:border-brand-green"
      }`}
    >
      <span className={`block font-display font-bold italic ${selected ? "text-brand-lime" : "text-white"}`}>{label}</span>
      <span className="mt-1 block text-xs text-brand-silver">{description}</span>
    </button>
  );
}

const changeClass = (v: number) => (v > 0.05 ? "text-brand-lime" : v < -0.05 ? "text-brand-silver/70" : "text-brand-silver");

export function TrainingScreen() {
  const [club, setClub] = useState<SavedClub | null>(null);
  const [settings, setSettings] = useState<TrainingSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan tek seferlik yükleme
    setClub(loadClub());
    setSettings(loadTrainingSettings());
    setLoaded(true);
  }, []);

  if (!loaded) return null;

  const update = (next: TrainingSettings) => {
    setSettings(next);
    saveTrainingSettings(next);
  };

  if (!club) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-white">Antrenman</h1>
        <p className="mt-3 text-brand-silver">Antrenman için önce kulübünü kur ve kadronu oluştur.</p>
        <Link
          href="/kulup-kur"
          className="mt-6 inline-block -skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal"
        >
          Kulübünü kur
        </Link>
      </section>
    );
  }

  const previews = previewSquad(club.players, settings);
  const byId = new Map(previews.map((p) => [p.playerId, p]));
  const bands = ageBandSummary(club.players, previews);
  const sample = previews[0];
  const focusLabel = ATTRIBUTE_GROUPS[settings.focus].label;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="font-display text-3xl font-extrabold italic text-white">Antrenman</h1>
        <p className="text-sm text-brand-silver">Antrenman sahası: {TRAINING_GROUND_LEVEL}. seviye · Seçimin bu tarayıcıda saklanır.</p>
      </header>

      <section aria-labelledby="yogunluk">
        <h2 id="yogunluk" className="mb-2 font-display text-lg font-bold italic text-white">Yoğunluk</h2>
        <div role="radiogroup" aria-labelledby="yogunluk" className="grid gap-2 sm:grid-cols-3">
          {INTENSITIES.map((i) => (
            <OptionCard
              key={i.id}
              selected={settings.intensity === i.id}
              onSelect={() => update({ ...settings, intensity: i.id })}
              label={i.label}
              description={i.description}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="odak">
        <h2 id="odak" className="mb-2 font-display text-lg font-bold italic text-white">Odak</h2>
        <div role="radiogroup" aria-labelledby="odak" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {FOCUSES.map((f) => (
            <OptionCard
              key={f}
              selected={settings.focus === f}
              onSelect={() => update({ ...settings, focus: f })}
              label={ATTRIBUTE_GROUPS[f].label}
              description={FOCUS_DESCRIPTIONS[f]}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="onizleme" className="space-y-3">
        <h2 id="onizleme" className="font-display text-lg font-bold italic text-white">
          Önizleme: {PREVIEW_SESSIONS} antrenman sonrası
        </h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {bands.map((b) => (
            <div key={b.band} className="rounded-xl border border-brand-green/50 bg-brand-deep/40 p-3">
              <p className="text-xs text-brand-silver">{AGE_BAND_LABELS[b.band]} · {b.count} oyuncu</p>
              <p className={`mt-1 font-mono text-2xl font-bold ${changeClass(b.focusChange)}`}>{formatChange(b.focusChange)}</p>
              <p className="text-xs text-brand-silver/70">{focusLabel} ortalaması</p>
            </div>
          ))}
        </div>
        {sample && (
          <p className="text-xs text-brand-silver/80">
            Her antrenmanda kondisyon %{100 - sample.conditionAfter} düşer, sakatlık riski yaklaşık %
            {(sample.injuryRisk * 100).toFixed(1).replace(".", ",")}. Antrenmanlar arasında kondisyonun toparlandığı varsayılır.
          </p>
        )}

        <div className="overflow-hidden rounded-2xl border border-brand-green/50 bg-brand-deep/30">
          <table className="w-full table-fixed text-sm">
            <thead className="bg-brand-deep text-xs uppercase tracking-wide text-brand-silver/80">
              <tr>
                <th scope="col" className="py-2.5 pl-3 text-left">Oyuncu</th>
                <th scope="col" className="w-14 text-center">Yaş</th>
                <th scope="col" className="w-20 text-center" title={`${focusLabel} ortalaması`}>{focusLabel}</th>
                <th scope="col" className="hidden w-20 text-center sm:table-cell" title="Tüm özelliklerin ortalaması">Genel</th>
                <th scope="col" className="hidden w-28 pr-3 text-center sm:table-cell" title="Bir antrenman sonrası">Kondisyon</th>
              </tr>
            </thead>
            <tbody>
              {club.players.map((p) => {
                const pr = byId.get(p.id);
                if (!pr) return null;
                return (
                  <tr key={p.id} className="border-t border-brand-green/25">
                    <td className="truncate py-2 pl-3 text-white">
                      <span className="mr-2 font-mono text-xs text-brand-silver/70">{p.position}</span>
                      {p.firstName} {p.lastName}
                    </td>
                    <td className="text-center font-mono text-brand-silver">{p.age}</td>
                    <td className={`text-center font-mono font-bold ${changeClass(pr.focusChange)}`}>{formatChange(pr.focusChange)}</td>
                    <td className={`hidden text-center font-mono sm:table-cell ${changeClass(pr.overallChange)}`}>{formatChange(pr.overallChange)}</td>
                    <td className="hidden pr-3 text-center font-mono text-brand-silver sm:table-cell">
                      %{p.condition} → %{pr.conditionAfter}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
