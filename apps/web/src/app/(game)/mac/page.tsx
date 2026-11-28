"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MatchReport } from "@/features/match-report/components/MatchReport";
import { playDemoMatch } from "@/features/match-report/lib/demo-match";
import { loadClub } from "@/features/team-builder/lib/storage";

const MATCH_MINUTES = 90;
const MILLISECONDS_PER_MINUTE = 200;

function loadDemoMatch() {
  const club = loadClub();
  if (!club) return null;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
  return playDemoMatch(club, seed);
}

export default function MatchPage() {
  const [match, setMatch] = useState<ReturnType<typeof loadDemoMatch>>();
  const [minute, setMinute] = useState<number>();

  useEffect(() => {
    const timer = window.setTimeout(() => setMatch(loadDemoMatch()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (minute === undefined) return;
    const timer = window.setTimeout(() => {
      setMinute(minute + 1 >= MATCH_MINUTES ? undefined : minute + 1);
    }, MILLISECONDS_PER_MINUTE);
    return () => window.clearTimeout(timer);
  }, [minute]);

  function replay() {
    setMinute(undefined);
    setMatch(loadDemoMatch());
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 text-brand-silver">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold italic sm:text-4xl">Maç raporu</h1>
          <p className="mt-1 text-sm">Bot kulübe karşı demo maçı</p>
        </div>
        {match && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setMinute(minute === undefined ? 0 : undefined)}
              className="rounded-lg border border-brand-green bg-brand-deep px-4 py-2 text-sm font-bold">
              {minute === undefined ? "İzle" : "Sonucu göster"}
            </button>
            <button type="button" onClick={replay}
              className="rounded-lg bg-brand-lime px-4 py-2 text-sm font-bold text-brand-charcoal">
              Tekrar oynat
            </button>
          </div>
        )}
      </header>

      {match === undefined && <p role="status">Maç hazırlanıyor…</p>}
      {match === null && (
        <section className="rounded-2xl border border-brand-green bg-brand-deep p-4">
          <p className="mb-4">Demo maçını oynamak için önce kulübünü kur.</p>
          <Link href="/kulup-kur" className="inline-block rounded-lg bg-brand-lime px-4 py-2 text-sm font-bold text-brand-charcoal">
            Kulüp kur
          </Link>
        </section>
      )}
      {match && <MatchReport {...match} minute={minute} />}
    </div>
  );
}
