"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LiveMatch as MatchPlayer } from "../live-match/LiveMatch";
import { Halftime } from "./Halftime";
import type { Broadcast } from "./broadcast";
import type { ZonedScript } from "./lineups";
import { getMatchTiming } from "./timing";
import { matchFrame, matchTimeLabel } from "../live-match/lib/clock";

type Props = {
  script: ZonedScript;
  broadcast?: Broadcast | null;
  kickoffMs: number;
  serverNowMs: number;
  isDemo: boolean;
  hasResult: boolean;
};

function LiveBroadcast({ script, broadcast, kickoffMs, serverNowMs }: {
  script: ZonedScript; broadcast: Broadcast; kickoffMs: number; serverNowMs: number;
}) {
  const router = useRouter();
  const [clock, setClock] = useState({ serverNowMs, elapsed: 0 });
  const now = serverNowMs + (clock.serverNowMs === serverNowMs ? clock.elapsed : 0);
  const [first, second] = broadcast.halves;
  const inBreak = !second && now >= Date.parse(broadcast.halftimeStarts);
  const triggerAt = second ? Date.parse(second.start) + second.duration : Date.parse(broadcast.halftimeEnds);
  const shouldTrigger = now >= triggerAt;

  useEffect(() => {
    const receivedAt = performance.now();
    const timer = window.setInterval(() => setClock({ serverNowMs, elapsed: performance.now() - receivedAt }), 250);
    return () => window.clearInterval(timer);
  }, [serverNowMs]);

  useEffect(() => {
    let active = true;
    let pending = false;
    async function update() {
      if (pending) return;
      pending = true;
      try {
        if (shouldTrigger) {
          await fetch("/api/match/" + encodeURIComponent(script.matchId) + "/second-half", { method: "POST" });
        }
      } catch {
        // Bağlantı geri geldiğinde sonraki yoklama tekrar dener.
      } finally {
        pending = false;
        if (active) router.refresh();
      }
    }
    const timer = window.setInterval(() => void update(), inBreak && !shouldTrigger ? 3000 : 1000);
    if (inBreak || shouldTrigger) void update();
    return () => { active = false; window.clearInterval(timer); };
  }, [router, script.matchId, shouldTrigger, inBreak]);

  if (inBreak && first) {
    const side = broadcast.manager?.clubId === broadcast.homeId ? "home" : "away";
    return <Halftime id={script.matchId} homeId={broadcast.homeId} homeName={script.home.name} awayName={script.away.name}
      events={first.events} currentFormation={broadcast.lineups?.[side].formation}
      remainingMs={Date.parse(broadcast.halftimeEnds) - now} manager={broadcast.manager} />;
  }
  return <MatchPlayer script={script} startAt={kickoffMs} serverNow={serverNowMs} liveIsGrowing />;
}

export function LiveMatch({ broadcast, ...props }: Props) {
  if (broadcast) return <LiveBroadcast {...props} broadcast={broadcast} />;
  return <WaitingMatch {...props} />;
}

function WaitingMatch({ script, kickoffMs, serverNowMs, isDemo, hasResult }: Props) {
  const router = useRouter();
  const [clock, setClock] = useState({ serverNowMs, elapsedMs: 0 });
  const [replayStartMs, setReplayStartMs] = useState<number | null>(null);
  const nowMs = serverNowMs + (clock.serverNowMs === serverNowMs ? clock.elapsedMs : 0);
  const matchDurationMs = hasResult ? script.durationMs : Infinity;
  const match = getMatchTiming(kickoffMs, matchDurationMs, nowMs);
  const replay = replayStartMs === null ? null : getMatchTiming(replayStartMs, script.durationMs, nowMs);
  const playingReplay = replay?.phase === "live";
  const waitingForResult = match.phase !== "scheduled" && !hasResult;

  useEffect(() => {
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      setClock({ serverNowMs, elapsedMs: performance.now() - startedAt });
    }, 250);
    return () => window.clearInterval(timer);
  }, [serverNowMs]);

  useEffect(() => {
    if (!waitingForResult) return;
    const first = window.setTimeout(() => router.refresh(), 0);
    const timer = window.setInterval(() => router.refresh(), isDemo ? 15_000 : 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [router, waitingForResult, isDemo]);

  if (!isDemo && waitingForResult) {
    return <MatchPlayer script={script} startAt={kickoffMs} serverNow={serverNowMs} liveIsGrowing />;
  }

  const playbackMs = playingReplay ? replay.playbackMs : match.playbackMs;
  const frame = matchFrame(script, match.phase === "scheduled" || !hasResult ? -1 : playbackMs, 5);
  const recent = frame.subtitles.reverse();
  const seconds = Math.ceil(match.countdownMs / 1000);
  const countdown = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0")).join(":");

  return (
    <div className="mx-auto max-w-3xl space-y-4 text-brand-silver">
      <section className="space-y-4 rounded-2xl border border-brand-green bg-brand-deep p-5 text-center sm:p-8">
        <h1 className="font-display text-2xl font-extrabold italic sm:text-4xl">
          {script.home.name} – {script.away.name}
        </h1>
        {match.phase === "scheduled" ? (
          <p>Başlama vuruşuna <span className="font-bold tabular-nums text-brand-lime">{countdown}</span></p>
        ) : (
          <>
            <p className="text-sm font-semibold">
              {playingReplay ? "Tekrar" : match.phase === "live" ? "Canlı" : "Maç sona erdi"}
              {frame.action && (playingReplay || match.phase === "live") ? ` · ${matchTimeLabel(frame)}` : ""}
            </p>
            <p className="font-display text-4xl font-extrabold tabular-nums">
              {frame.score.home} – {frame.score.away}
            </p>
            {waitingForResult && <p className="text-sm">Maç sonucu bekleniyor.</p>}
            {isDemo && hasResult && <p className="text-sm">Örnek maç senaryosu gösteriliyor.</p>}
          </>
        )}
        {match.phase === "finished" && !playingReplay && (
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setReplayStartMs(nowMs)}
              className="rounded-lg bg-brand-lime px-4 py-2 font-bold text-brand-charcoal">
              Tekrarı izle
            </button>
            <Link href="?rapor=1" prefetch={false} className="rounded-lg border border-brand-green px-4 py-2 font-bold">
              Maç raporu
            </Link>
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section className="rounded-2xl border border-brand-green bg-brand-charcoal p-5">
          <h2 className="font-display text-xl font-bold">Maç anlatımı</h2>
          <ol className="mt-2 divide-y divide-brand-green">
            {recent.map((action) => (
              <li key={action.id} className="flex gap-3 py-2 text-sm">
                <span className="w-9 shrink-0 font-semibold tabular-nums">{action.minute}′</span>
                <span>{action.commentary}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
