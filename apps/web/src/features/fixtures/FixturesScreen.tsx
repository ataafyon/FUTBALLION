"use client";

import { ROUNDS_PER_SEASON, type Fixture } from "@futballion/shared";
import Link from "next/link";
import { useState } from "react";
import { ClubCrest } from "@/features/crest/components/ClubCrest";
import { useSeason } from "@/features/season/useSeason";
import type { SeasonClub } from "@/features/season/lib/types";
import { clubFixtures, defaultRound, fixturesForRound, formatKickoffTr, outcomeFor, type Outcome } from "./lib/fixtures";

type View = "round" | "mine";

const OUTCOME_STYLE: Record<Outcome, { className: string; title: string }> = {
  G: { className: "bg-brand-lime text-brand-charcoal", title: "Galibiyet" },
  B: { className: "bg-brand-silver/25 text-brand-silver", title: "Beraberlik" },
  M: { className: "border border-brand-silver/40 text-brand-silver/70", title: "Mağlubiyet" },
};

function ClubSide({ club, align }: { club: SeasonClub | undefined; align: "left" | "right" }) {
  if (!club) return <span />;
  return (
    <span className={`flex min-w-0 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <ClubCrest crest={club.crest} name={club.name} size={28} />
      <span className={`truncate ${club.isUser ? "font-bold text-brand-lime" : "text-white"}`}>
        <span className="sm:hidden">{club.shortName}</span>
        <span className="hidden sm:inline">{club.name}</span>
      </span>
    </span>
  );
}

function MatchRow({
  fixture,
  clubs,
  userClubId,
  showRound,
}: {
  fixture: Fixture;
  clubs: Map<string, SeasonClub>;
  userClubId: string | undefined;
  showRound?: boolean;
}) {
  const isUser = fixture.homeClubId === userClubId || fixture.awayClubId === userClubId;
  const outcome = userClubId && isUser ? outcomeFor(fixture, userClubId) : null;
  return (
    <li
      aria-current={isUser ? "true" : undefined}
      className={`rounded-xl border px-3 py-2.5 ${isUser ? "border-brand-lime/50 bg-brand-green/30" : "border-brand-green/40 bg-brand-deep/30"}`}
    >
      <p className="mb-1.5 flex items-center justify-between text-xs text-brand-silver/80">
        <span>{showRound ? `${fixture.round}. hafta · ` : ""}{formatKickoffTr(fixture.kickoffAt)}</span>
        {outcome && (
          <span
            title={OUTCOME_STYLE[outcome].title}
            className={`flex h-5 w-5 items-center justify-center rounded text-[0.625rem] font-bold ${OUTCOME_STYLE[outcome].className}`}
          >
            {outcome}
          </span>
        )}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <ClubSide club={clubs.get(fixture.homeClubId)} align="left" />
        <span
          className={`min-w-14 rounded-md px-2 py-1 text-center font-mono text-sm font-bold ${
            fixture.result ? "bg-brand-charcoal text-white" : "text-brand-silver/70"
          }`}
        >
          {fixture.result ? `${fixture.result.homeGoals} - ${fixture.result.awayGoals}` : "–"}
        </span>
        <ClubSide club={clubs.get(fixture.awayClubId)} align="right" />
      </div>
    </li>
  );
}

export function FixturesScreen() {
  const { season, loading, playNextRound } = useSeason();
  const [view, setView] = useState<View>("round");
  const [selectedRound, setSelectedRound] = useState<number | null>(null);

  if (loading) return null;

  if (!season) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green bg-brand-deep px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-white">Fikstür</h1>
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

  const round = selectedRound ?? defaultRound(season.nextRound);
  const clubs = new Map(season.clubs.map((c) => [c.id, c]));
  const userClubId = season.clubs.find((c) => c.isUser)?.id;
  const seasonOver = season.nextRound > ROUNDS_PER_SEASON;
  const list = view === "mine" && userClubId ? clubFixtures(season.fixtures, userClubId) : fixturesForRound(season.fixtures, round, userClubId);

  const playRound = () => {
    const played = season.nextRound;
    playNextRound();
    setSelectedRound(played);
    setView("round");
  };

  const tab = (value: View, label: string) => (
    <button
      type="button"
      aria-pressed={view === value}
      onClick={() => setView(value)}
      className={`rounded-lg border px-3 py-1.5 text-sm ${
        view === value ? "border-brand-lime bg-brand-lime/10 text-brand-lime" : "border-brand-green/50 text-brand-silver hover:border-brand-green"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold italic text-white">Fikstür</h1>
          <p className="text-sm text-brand-silver">
            Sezon {season.season} · {seasonOver ? "Sezon bitti" : `Sıradaki: ${season.nextRound}. hafta`}
          </p>
        </div>
        {!seasonOver && (
          <button
            type="button"
            onClick={playRound}
            className="-skew-x-6 rounded-lg bg-brand-lime px-5 py-2.5 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal hover:brightness-110"
          >
            {season.nextRound}. haftayı oynat
          </button>
        )}
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {tab("round", "Haftalar")}
        {tab("mine", "Benim maçlarım")}
      </div>

      {view === "round" && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-green/40 bg-brand-deep/40 p-2">
          <button
            type="button"
            aria-label="Önceki hafta"
            disabled={round <= 1}
            onClick={() => setSelectedRound(round - 1)}
            className="h-10 w-10 rounded-lg text-xl text-brand-silver hover:bg-brand-deep disabled:opacity-30"
          >
            ‹
          </button>
          <label className="flex items-center gap-2 font-display font-bold italic text-white">
            <select
              value={round}
              onChange={(e) => setSelectedRound(Number(e.target.value))}
              aria-label="Hafta seç"
              className="rounded-md border border-brand-green/60 bg-brand-charcoal px-2 py-1.5 text-white outline-none focus:border-brand-lime"
            >
              {Array.from({ length: ROUNDS_PER_SEASON }, (_, i) => i + 1).map((r) => (
                <option key={r} value={r}>
                  {r}. hafta
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            aria-label="Sonraki hafta"
            disabled={round >= ROUNDS_PER_SEASON}
            onClick={() => setSelectedRound(round + 1)}
            className="h-10 w-10 rounded-lg text-xl text-brand-silver hover:bg-brand-deep disabled:opacity-30"
          >
            ›
          </button>
        </div>
      )}

      <ul className="space-y-2">
        {list.map((f) => (
          <MatchRow key={f.id} fixture={f} clubs={clubs} userClubId={userClubId} showRound={view === "mine"} />
        ))}
      </ul>
    </div>
  );
}
