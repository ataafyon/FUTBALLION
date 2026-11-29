"use client";

import type { CommentaryLine } from "@futballion/commentary";
import type { MatchResult } from "@futballion/shared";
import { useEffect, useMemo, useState } from "react";
import { MatchLineups } from "../live-match/MatchLineups";
import { Pitch } from "./Pitch";
import { buildMatchTimeline } from "./lib/timeline";

const speeds = [1, 2, 4] as const;
const minuteDuration = 1_200;
const controlClass = "min-h-9 rounded-lg border border-brand-green px-3 py-1 text-sm font-semibold";

interface MatchViewerProps {
  result: MatchResult;
  homeName: string;
  awayName: string;
  commentary: CommentaryLine[];
}

export function MatchViewer({ result, homeName, awayName, commentary }: MatchViewerProps) {
  const timeline = useMemo(() => buildMatchTimeline(result), [result]);
  const lastMinute = timeline.length - 1;
  const [minute, setMinute] = useState(0);
  const [speed, setSpeed] = useState<(typeof speeds)[number]>(1);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const frame = timeline[minute];
  const duration = minuteDuration / speed;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (minute === lastMinute) {
        setFinished(true);
        setPlaying(false);
      } else {
        setMinute(minute + 1);
      }
    }, duration);
    return () => window.clearTimeout(timer);
  }, [duration, lastMinute, minute, playing]);

  function togglePlayback() {
    if (finished) {
      setMinute(0);
      setFinished(false);
    }
    setPlaying(!playing);
  }

  function skipToEnd() {
    setMinute(lastMinute);
    setPlaying(false);
    setFinished(true);
  }

  const lines = commentary.filter((line) => finished
    ? line.kind === "fulltime"
    : line.minute === minute && line.kind !== "fulltime");
  const goal = !finished && frame.events.some((event) => event.type === "goal");

  return (
    <section
      aria-label="Maç izleme"
      className="mx-auto grid max-w-3xl gap-2 rounded-2xl border border-brand-green bg-brand-deep p-2 text-brand-silver sm:p-3"
    >
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center font-display font-bold">
        <span className="min-w-0 break-words text-sm text-brand-lime sm:text-base">{homeName}</span>
        <div className="min-w-16 rounded-lg bg-brand-charcoal px-2 py-1 leading-tight">
          <p className="text-xl tabular-nums">
            {finished ? result.homeGoals : frame.homeGoals} – {finished ? result.awayGoals : frame.awayGoals}
          </p>
          <p className="text-xs tabular-nums">{minute}&apos;</p>
        </div>
        <span className="min-w-0 break-words text-sm sm:text-base">{awayName}</span>
      </header>

      <Pitch ball={frame.ball} goal={goal} duration={finished ? 0 : duration * 0.55} />

      <div className="grid gap-2 [@media(orientation:landscape)_and_(max-height:500px)]:grid-cols-[minmax(0,1fr)_auto] [@media(orientation:landscape)_and_(max-height:500px)]:items-center">
        <div
          aria-live="polite"
          className="max-h-14 min-h-8 overflow-y-auto rounded-lg bg-brand-charcoal px-2 py-1 text-sm"
        >
          {lines.length ? lines.map((line, index) => (
            <p key={index}>{line.text}</p>
          )) : <p aria-hidden="true">Oyun sürüyor.</p>}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={togglePlayback} className={`${controlClass} bg-brand-lime text-brand-charcoal`}>
            {finished ? "Tekrar izle" : playing ? "Duraklat" : "Oynat"}
          </button>
          <div role="group" aria-label="Oynatma hızı" className="flex gap-1">
            {speeds.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={speed === option}
                onClick={() => setSpeed(option)}
                className={`${controlClass} ${speed === option ? "bg-brand-green" : "bg-brand-charcoal"}`}
              >
                {option}x
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={skipToEnd}
            disabled={finished}
            className={`${controlClass} bg-brand-charcoal disabled:opacity-50`}
          >
            Sona atla
          </button>
        </div>
      </div>
      <MatchLineups homeName={homeName} awayName={awayName} />
    </section>
  );
}
