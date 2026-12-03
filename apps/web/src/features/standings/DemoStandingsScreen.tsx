"use client";

import Link from "next/link";
import { LoadingStatus } from "@/features/season/LoadingStatus";
import { useSeason } from "@/features/season/useSeason";
import { StandingsScreen } from "./StandingsScreen";
import { buildTable, DEMO_TIER, formatRoundLabel } from "./lib/table";

export function DemoStandingsScreen() {
  const { season, loading } = useSeason();

  if (loading) return <LoadingStatus label="Puan durumu" />;

  if (!season) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-brand-silver">Puan Durumu</h1>
        <p className="mt-3 text-brand-silver">Ligin henüz başlamadı. Önce kulübünü kur.</p>
        <Link
          href="/kulup-kur"
          className="mt-6 inline-block -skew-x-6 rounded-lg bg-brand-lime px-8 py-3 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal"
        >
          Kulübünü kur
        </Link>
      </section>
    );
  }

  return (
    <StandingsScreen
      clubs={season.clubs}
      table={buildTable(season.clubs, season.fixtures, DEMO_TIER)}
      tier={DEMO_TIER}
      season={season.season}
      roundLabel={formatRoundLabel(Math.min(season.nextRound - 1, 30))}
    />
  );
}
