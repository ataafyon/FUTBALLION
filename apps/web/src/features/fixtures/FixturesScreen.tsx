"use client";

import { formatCountdown, nextKickoff } from "@futballion/schedule";
import { ROUNDS_PER_SEASON, type Fixture } from "@futballion/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ClubCrest } from "../crest/components/ClubCrest";
import { LoadingStatus } from "../season/LoadingStatus";
import { useSeason } from "../season/useSeason";
import { liveMatchHref } from "../live-match-data/timing";
import { clubFixtures, defaultRound, fixturesForRound, formatKickoffTr, outcomeFor, type Outcome } from "./lib/fixtures";
import { cupLabel, formatCupScore } from "../cup/lib/bracket";
import type { FixtureClub, RemoteSchedule, ScheduleFixture } from "./lib/remote-fixtures";

type View = "round" | "calendar" | "mine";
const DEMO_ROUNDS = Array.from({ length: ROUNDS_PER_SEASON }, (_, i) => i + 1);

const OUTCOME_STYLE: Record<Outcome, { className: string; title: string }> = {
  G: { className: "bg-brand-lime text-brand-charcoal", title: "Galibiyet" },
  B: { className: "bg-brand-silver/25 text-brand-silver", title: "Beraberlik" },
  M: { className: "border border-brand-silver/40 text-brand-silver/70", title: "Mağlubiyet" },
};

function ClubSide({ club, align }: { club: FixtureClub | undefined; align: "left" | "right" }) {
  if (!club) return <span className="text-xs text-brand-silver">Bilinmeyen kulüp</span>;
  return (
    <span className={`flex min-w-0 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <ClubCrest crest={club.crest} name={club.name} size={28} />
      <span className={`truncate ${club.isUser ? "font-bold text-brand-lime" : "text-brand-silver"}`}>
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
  href,
}: {
  fixture: ScheduleFixture;
  clubs: Map<string, FixtureClub>;
  userClubId: string | undefined;
  showRound?: boolean;
  /** Sunucu maçında izleme/devre arası/rapor sayfası; demo maçta yok. */
  href?: string;
}) {
  const isUser = fixture.homeClubId === userClubId || fixture.awayClubId === userClubId;
  const outcome = userClubId && isUser ? outcomeFor(fixture, userClubId) : null;
  const content = (
    <>
      <p className="mb-1.5 flex items-center justify-between text-xs text-brand-silver/80">
        <time dateTime={fixture.kickoffAt}>
          {fixture.kind === "cup" ? `${cupLabel(fixture.round)} · ` : showRound ? `${fixture.round}. hafta · ` : ""}{formatKickoffTr(fixture.kickoffAt)}
        </time>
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
          className={`min-w-14 rounded-md px-2 py-1 text-center font-display text-lg font-extrabold tabular-nums ${
            fixture.result ? "bg-brand-charcoal text-brand-silver" : "text-brand-silver/70"
          }`}
        >
          {fixture.kind === "cup" ? formatCupScore(fixture.result)
            : fixture.result ? `${fixture.result.homeGoals} - ${fixture.result.awayGoals}` : "–"}
        </span>
        <ClubSide club={clubs.get(fixture.awayClubId)} align="right" />
      </div>
    </>
  );
  return (
    <li
      aria-current={isUser ? "true" : undefined}
      className={`rounded-xl border ${href ? "" : "px-3 py-2.5 "}${isUser ? "border-brand-lime/50 bg-brand-green/30" : "border-brand-green/40 bg-brand-deep/30"}`}
    >
      {href ? (
        <Link href={href} className="block rounded-xl px-3 py-2.5 hover:bg-brand-green/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-lime">
          {content}
        </Link>
      ) : content}
    </li>
  );
}

export function FixturesScreen({ remoteSchedule }: { remoteSchedule: RemoteSchedule | null }) {
  return remoteSchedule ? <FixtureBoard schedule={remoteSchedule} /> : <DemoFixtures />;
}

function DemoFixtures() {
  const { season, loading, playNextRound } = useSeason();

  if (loading) return <LoadingStatus label="Fikstür" />;

  if (!season) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm px-6 py-12 text-center">
        <h1 className="font-display text-3xl font-extrabold italic text-brand-silver">Fikstür</h1>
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
    <FixtureBoard
      schedule={{
        ...season,
        rounds: DEMO_ROUNDS,
        nextRound: season.nextRound <= ROUNDS_PER_SEASON ? defaultRound(season.nextRound) : null,
      }}
      playNextRound={playNextRound}
    />
  );
}

function useFixtureClock(serverNowMs?: number) {
  const [clock, setClock] = useState<{ base: number | undefined; now: number }>();
  useEffect(() => {
    const startedAt = performance.now();
    const origin = serverNowMs ?? Date.now();
    const tick = () => setClock({ base: serverNowMs, now: origin + (performance.now() - startedAt) });
    const initial = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [serverNowMs]);

  return clock?.base === serverNowMs ? (clock?.now ?? serverNowMs) : serverNowMs;
}

function NextMatchCountdown({ fixtures, now }: { fixtures: readonly Fixture[]; now?: Date }) {
  const upcoming = now && nextKickoff(fixtures, now);
  if (!now || !upcoming) return null;
  return (
    <p className="rounded-xl border border-brand-green/40 bg-brand-deep/40 p-3 text-sm text-brand-silver">
      <strong>Sıradaki maç</strong>
      {" · "}
      <time dateTime={upcoming.kickoffAt}>{formatKickoffTr(upcoming.kickoffAt)}</time>
      {" · "}
      {formatCountdown(Date.parse(upcoming.kickoffAt) - now.getTime())} kaldı
    </p>
  );
}

function FixtureBoard({ schedule, playNextRound }: {
  schedule: RemoteSchedule;
  playNextRound?: () => void;
}) {
  const nowMs = useFixtureClock(schedule.serverNowMs);
  const [view, setView] = useState<View>(() =>
    schedule.fixtures.some(({ kind }) => kind === "cup") ? "calendar" : "round");
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const { season, rounds, nextRound, fixtures } = schedule;
  const round = selectedRound ?? nextRound ?? rounds.at(-1);
  const roundIndex = rounds.findIndex((value) => value === round);
  const clubs = new Map(schedule.clubs.map((club) => [club.id, club]));
  const userClubId = schedule.clubs.find((club) => club.isUser)?.id;
  const myFixtures = userClubId ? clubFixtures(fixtures, userClubId) : [];
  const roundFixtures = round === undefined ? [] : fixturesForRound(fixtures, round, userClubId);
  const list = {
    mine: myFixtures,
    round: roundFixtures,
    calendar: view === "calendar" ? [...fixtures].sort((a, b) => Date.parse(a.kickoffAt) - Date.parse(b.kickoffAt)) : [],
  }[view];

  const playRound = () => {
    playNextRound?.();
    setSelectedRound(nextRound);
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
          <h1 className="font-display text-3xl font-extrabold italic text-brand-silver">Fikstür</h1>
          <p className="text-sm text-brand-silver">
            Sezon {season}
            {nextRound !== null ? ` · Sıradaki hafta ${nextRound}` : rounds.length > 0 && " · Sezon bitti"}
          </p>
        </div>
        {playNextRound && nextRound !== null && (
          <button
            type="button"
            onClick={playRound}
            className="-skew-x-6 rounded-lg bg-brand-lime px-5 py-2.5 font-display font-extrabold uppercase italic tracking-wider text-brand-charcoal hover:brightness-110"
          >
            {nextRound}. haftayı oynat
          </button>
        )}
      </header>

      {userClubId && <NextMatchCountdown fixtures={myFixtures} now={nowMs === undefined ? undefined : new Date(nowMs)} />}

      {fixtures.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {tab("round", "Haftalar")}
          {tab("calendar", "Takvim")}
          {userClubId && tab("mine", "Sadece benim maçlarım")}
        </div>
      )}

      {view === "round" && round !== undefined && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-green/40 bg-brand-deep/40 p-2">
          <button
            type="button"
            aria-label="Önceki hafta"
            disabled={roundIndex <= 0}
            onClick={() => setSelectedRound(rounds[roundIndex - 1] ?? null)}
            className="h-10 w-10 rounded-lg text-xl text-brand-silver hover:bg-brand-deep disabled:opacity-30"
          >
            ‹
          </button>
          <label className="flex items-center gap-2 font-display font-bold italic text-brand-silver">
            <select
              value={round}
              onChange={(e) => setSelectedRound(Number(e.target.value))}
              aria-label="Hafta seç"
              className="rounded-md border border-brand-green/60 bg-brand-charcoal px-2 py-1.5 text-brand-silver outline-none focus:border-brand-lime"
            >
              {rounds.map((r) => (
                <option key={r} value={r}>
                  {r}. hafta
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            aria-label="Sonraki hafta"
            disabled={roundIndex >= rounds.length - 1}
            onClick={() => setSelectedRound(rounds[roundIndex + 1] ?? null)}
            className="h-10 w-10 rounded-lg text-xl text-brand-silver hover:bg-brand-deep disabled:opacity-30"
          >
            ›
          </button>
        </div>
      )}

      {list.length === 0 && (
        <p className="rounded-2xl border border-brand-green bg-brand-deep p-4 text-brand-silver">
          Gösterilecek maç yok.
        </p>
      )}
      <section className="rounded-2xl border border-brand-green/40 bg-brand-charcoal/75 p-4 shadow-xl ring-1 ring-brand-green/20 backdrop-blur-sm">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-extrabold italic text-brand-silver before:h-1 before:w-5 before:shrink-0 before:rounded-full before:bg-brand-lime">Maçlar</h2>
        <ul className="space-y-2">
          {list.map((f) => (
            <MatchRow
              key={f.id}
              fixture={f}
              clubs={clubs}
              userClubId={userClubId}
              showRound={view !== "round"}
              href={schedule.serverNowMs !== undefined && nowMs !== undefined
                ? liveMatchHref(f.id, Date.parse(f.kickoffAt), nowMs, f.result !== null) ?? undefined
                : undefined}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}
