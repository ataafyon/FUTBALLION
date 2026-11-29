"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MatchScript } from "@futballion/match-script";
import { livePosition, playbackPosition, subscribeToClock, type Playback, type PlaybackRate } from "./lib/clock";

interface Clock {
  script: MatchScript;
  startAt?: number;
  serverNow?: number;
  offset: number;
  playback: Playback;
}

function snapshot(clock: Clock, now: number) {
  const { playback, script, startAt } = clock;
  const position = playbackPosition(playback, script.durationMs, now, startAt);
  return {
    position,
    limit: startAt === undefined ? script.durationMs : livePosition(script.durationMs, startAt, now),
    waiting: startAt !== undefined && now < startAt,
    playing: playback.playing && position < script.durationMs,
    rate: playback.rate,
    followingLive: playback.followingLive,
  };
}

/** startAt, Unix başlangıç zamanı (milisaniye). Verilmezse senaryo yerel olarak oynar. */
export function useMatchClock(script: MatchScript, { startAt, serverNow, autoPlay = true }: {
  startAt?: number; serverNow?: number; autoPlay?: boolean;
} = {}) {
  const clock = useRef<Clock>(null);
  const [published, setPublished] = useState<{ clock: Clock; value: ReturnType<typeof snapshot> }>();
  const current = published?.clock.script === script && published.clock.startAt === startAt
    && published.clock.serverNow === serverNow ? published.value : undefined;
  const { durationMs } = script;

  useEffect(() => {
    const offset = serverNow === undefined ? 0 : serverNow - Date.now();
    const now = Date.now() + offset;
    const active: Clock = {
      script, startAt, serverNow, offset,
      playback: { position: 0, anchoredAt: now, rate: 1, playing: autoPlay, followingLive: startAt !== undefined },
    };
    clock.current = active;
    return subscribeToClock(() => {
      const value = snapshot(active, Date.now() + offset);
      setPublished((previous) => {
        const old = previous?.value;
        return previous?.clock === active && old
          && old.position === value.position && old.limit === value.limit && old.waiting === value.waiting
          && old.playing === value.playing && old.rate === value.rate && old.followingLive === value.followingLive
          ? previous : { clock: active, value };
      });
    });
  }, [script, startAt, serverNow, autoPlay]);

  // Kare döngüsü, React'e gönderilen özetten bağımsız olarak güncel zamanı okur.
  const readPosition = useCallback(() => {
    const active = clock.current;
    if (!active || active.script !== script || active.startAt !== startAt || active.serverNow !== serverNow) return -1;
    const now = Date.now() + active.offset;
    if (startAt !== undefined && now < startAt) return -1;
    return playbackPosition(active.playback, durationMs, now, startAt);
  }, [script, durationMs, startAt, serverNow]);

  function update(change: (playback: Playback, position: number, now: number) => Partial<Playback>) {
    const active = clock.current;
    if (!active || active.script !== script || active.startAt !== startAt || active.serverNow !== serverNow) return;
    const now = Date.now() + active.offset;
    const position = playbackPosition(active.playback, durationMs, now, startAt);
    active.playback = { ...active.playback, position, anchoredAt: now, ...change(active.playback, position, now) };
  }

  return {
    position: current?.position ?? 0,
    limit: current?.limit ?? (startAt === undefined ? durationMs : 0),
    waiting: current?.waiting ?? true,
    playing: current?.playing ?? false,
    rate: current?.rate ?? 1,
    followingLive: current?.followingLive ?? false,
    readPosition,
    togglePlaying: () => update((playback, position) => ({
      playing: !playback.playing || position >= durationMs,
      followingLive: false,
      position: position >= durationMs ? 0 : position,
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
