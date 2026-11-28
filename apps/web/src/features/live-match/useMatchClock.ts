"use client";

import { useEffect, useState } from "react";
import type { MatchScript } from "@futballion/match-script";
import { livePosition, playbackPosition, type Playback, type PlaybackRate } from "./lib/clock";

/** startAt, Unix başlangıç zamanı (milisaniye). Verilmezse senaryo yerel olarak oynar. */
export function useMatchClock(script: MatchScript, { startAt }: { startAt?: number } = {}) {
  const [clock, setClock] = useState<{
    script: MatchScript;
    startAt?: number;
    now: number;
    playback: Playback;
  }>();

  const current = clock && clock.script === script && clock.startAt === startAt ? clock : undefined;
  const { durationMs } = script;

  useEffect(() => {
    let frame = requestAnimationFrame(function tick() {
      const now = Date.now();
      setClock((previous) =>
        previous && previous.script === script && previous.startAt === startAt
          ? previous.now === now ? previous : { ...previous, now }
          : {
              script, startAt, now,
              playback: { position: 0, anchoredAt: now, rate: 1, playing: true, followingLive: startAt !== undefined },
            },
      );
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [script, startAt]);

  const position = current ? playbackPosition(current.playback, durationMs, current.now, startAt) : 0;
  const limit = startAt === undefined ? durationMs : current ? livePosition(durationMs, startAt, current.now) : 0;
  const waiting = !current || (startAt !== undefined && current.now < startAt);
  const playing = Boolean(current?.playback.playing && position < durationMs);

  function update(change: (playback: Playback, position: number, now: number) => Partial<Playback>) {
    const now = Date.now();
    setClock((previous) => {
      if (!previous || previous.script !== script || previous.startAt !== startAt) return previous;
      const position = playbackPosition(previous.playback, durationMs, now, startAt);
      return {
        ...previous, now,
        playback: { ...previous.playback, position, anchoredAt: now, ...change(previous.playback, position, now) },
      };
    });
  }

  return {
    position, limit, waiting, playing,
    rate: current?.playback.rate ?? 1,
    followingLive: current?.playback.followingLive ?? false,
    togglePlaying: () => update((playback, position) => ({
      playing: !playback.playing || position >= durationMs,
      followingLive: false,
      position: position >= durationMs && startAt === undefined ? 0 : position,
    })),
    setRate: (rate: PlaybackRate) => update(() => ({ rate, followingLive: false })),
    seek: (target: number) => update((playback, position, now) => ({
      position: Math.min(startAt === undefined ? durationMs : livePosition(durationMs, startAt, now), Math.max(0, target)),
      followingLive: false,
      playing: playback.playing && position < durationMs,
    })),
    goLive: () => update(() => ({ rate: 1, playing: true, followingLive: true })),
  };
}
