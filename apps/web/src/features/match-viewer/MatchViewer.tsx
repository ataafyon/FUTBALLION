"use client";

import type { ZonedScript } from "../live-match-data/lineups";
import { matchFrame, matchTimeLabel } from "../live-match/lib/clock";
import { MatchLineups } from "../live-match/MatchLineups";
import { MatchPitch } from "../live-match/MatchPitch";
import { useMatchClock } from "../live-match/useMatchClock";

const speeds = [1, 2, 4] as const;
const controlClass = "min-h-9 rounded-lg border border-brand-green px-3 py-1 text-sm font-semibold";

export function MatchViewer({ script, autoPlay = false }: { script: ZonedScript; autoPlay?: boolean }) {
  const clock = useMatchClock(script, { autoPlay });
  const { home, away } = script;
  const finished = clock.position >= script.durationMs;
  const frame = matchFrame(script, clock.position === 0 && !clock.playing ? -1 : clock.position);

  return (
    <section
      aria-label="Maç izleme"
      className="mx-auto grid max-w-3xl gap-2 rounded-2xl border border-brand-green bg-brand-deep p-2 text-brand-silver sm:p-3"
    >
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center font-display font-bold">
        <span className="min-w-0 break-words text-sm text-brand-lime sm:text-base">{home.name}</span>
        <div className="min-w-16 rounded-lg bg-brand-charcoal px-2 py-1 leading-tight">
          <p className="text-xl tabular-nums">
            {frame.score.home} – {frame.score.away}
          </p>
          <p className="text-xs tabular-nums">{matchTimeLabel(frame)}</p>
        </div>
        <span className="min-w-0 break-words text-sm sm:text-base">{away.name}</span>
      </header>

      <div className="relative grid h-[min(52vw,25rem)] place-items-center">
        <MatchPitch script={script} readPosition={clock.readPosition} />
        {frame.goal && <strong className="pointer-events-none absolute top-2 rounded-lg bg-brand-charcoal px-3 font-display text-2xl text-brand-lime">GOL!</strong>}
      </div>

      <div className="grid gap-2 [@media(orientation:landscape)_and_(max-height:500px)]:grid-cols-[minmax(0,1fr)_auto] [@media(orientation:landscape)_and_(max-height:500px)]:items-center">
        <div
          aria-live="polite"
          className="max-h-14 min-h-8 overflow-y-auto rounded-lg bg-brand-charcoal px-2 py-1 text-sm"
        >
          {frame.action?.highlight && <p>{frame.action.commentary}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={clock.togglePlaying} className={`${controlClass} bg-brand-lime text-brand-charcoal`}>
            {finished ? "Tekrar izle" : clock.playing ? "Duraklat" : "Oynat"}
          </button>
          <div role="group" aria-label="Oynatma hızı" className="flex gap-1">
            {speeds.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={clock.rate === option}
                onClick={() => clock.setRate(option)}
                className={`${controlClass} ${clock.rate === option ? "bg-brand-green" : "bg-brand-charcoal"}`}
              >
                {option}×
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => clock.seek(script.durationMs)}
            disabled={finished}
            className={`${controlClass} bg-brand-charcoal disabled:opacity-50`}
          >
            Sona atla
          </button>
        </div>
      </div>
      <MatchLineups homeName={home.name} awayName={away.name} script={script} />
    </section>
  );
}
