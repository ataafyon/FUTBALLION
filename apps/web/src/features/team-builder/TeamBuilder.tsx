"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEFAULT_CREST } from "@/features/crest/lib/options";
import { ClubStep } from "./components/ClubStep";
import { SquadStep } from "./components/SquadStep";
import { SummaryStep } from "./components/SummaryStep";
import { quickFillSquad } from "./lib/quick-fill";
import { validateClubInfo, validateSquad } from "./lib/rules";
import type { ClubDraft } from "./lib/types";

// Taslak şimdilik sadece bu tarayıcıda saklanır (kolaylık için).
// Kalıcı kayıt ve sunucu doğrulaması #3 (Supabase) ile gelecek.
const STORAGE_KEY = "futballion.clubDraft.v2";

const EMPTY_DRAFT: ClubDraft = {
  name: "",
  shortName: "",
  crest: DEFAULT_CREST,
  primaryColor: "#0b3d2e",
  secondaryColor: "#a6ff4d",
  players: [],
};

const STEPS = ["Kulüp", "Kadro", "Özet"] as const;

function loadDraft(): ClubDraft | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? ({ ...EMPTY_DRAFT, ...JSON.parse(raw) } as ClubDraft) : null;
  } catch {
    return null;
  }
}

function saveDraft(draft: ClubDraft) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Depolama kapalıysa sessizce geç; sihirbaz yine çalışır.
  }
}

export function TeamBuilder() {
  const [draft, setDraft] = useState<ClubDraft>(EMPTY_DRAFT);
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const saved = loadDraft();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan tek seferlik yükleme
    if (saved) setDraft(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveDraft(draft);
  }, [draft, loaded]);

  const clubIssues = validateClubInfo(draft);
  const squadIssues = validateSquad(draft.players);
  const canContinue = step === 0 ? clubIssues.length === 0 : step === 1 ? squadIssues.length === 0 : true;

  function quickFill() {
    if (draft.players.length > 0 && !window.confirm("Mevcut oyuncular silinip yeni 25 oyuncu oluşturulsun mu?")) return;
    setDraft((d) => ({ ...d, players: quickFillSquad(Math.floor(Math.random() * 1_000_000_000)) }));
  }

  if (done) {
    return (
      <div className="mx-auto max-w-lg space-y-4 text-center">
        <SummaryStep draft={draft} />
        <p className="font-display text-2xl font-extrabold italic text-brand-lime">Kulübün hazır!</p>
        <p className="text-sm text-brand-silver/70">
          Şimdilik sadece bu tarayıcıda kayıtlı. Kulübün sunucuya kaydedilmesi ve bir dünyaya katılma yakında gelecek.
        </p>
        <Link href="/kulup" className="inline-block rounded-lg bg-brand-lime px-6 py-3 font-display font-extrabold italic text-brand-charcoal">
          Oyuna gir
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <ol className="mb-8 flex gap-2">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`flex-1 -skew-x-6 rounded-md border px-3 py-2 text-center font-display text-sm font-bold italic uppercase tracking-wider ${
              i === step
                ? "border-brand-lime bg-brand-lime text-brand-charcoal"
                : i < step
                  ? "border-brand-green bg-brand-deep text-brand-lime"
                  : "border-brand-green/40 text-brand-silver/60"
            }`}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      <section className="rounded-2xl border border-brand-green/50 bg-brand-deep/30 p-4 sm:p-6">
        {step === 0 && <ClubStep draft={draft} issues={clubIssues} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />}
        {step === 1 && (
          <SquadStep
            players={draft.players}
            issues={squadIssues}
            onChange={(players) => setDraft((d) => ({ ...d, players }))}
            onQuickFill={quickFill}
          />
        )}
        {step === 2 && <SummaryStep draft={draft} />}
      </section>

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStep((s) => s - 1)}
          disabled={step === 0}
          className="rounded-lg border border-brand-green px-5 py-3 text-brand-silver disabled:invisible"
        >
          Geri
        </button>
        <button
          type="button"
          disabled={!canContinue}
          onClick={() => (step < STEPS.length - 1 ? setStep((s) => s + 1) : setDone(true))}
          className="-skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal shadow-[0_0_24px_-6px_var(--color-brand-lime)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
        >
          {step < STEPS.length - 1 ? "Devam" : "Kulübü kur"}
        </button>
      </div>
    </div>
  );
}
