"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MatchScript } from "@futballion/match-script";
import { createCameraTimeline, type CameraFrame } from "../match-3d/camera/replay-timeline";
import { livePosition, playbackPosition, subscribeToClock, type Playback, type PlaybackRate } from "./lib/clock";

interface Clock {
  script: MatchScript;
  startAt?: number;
  serverNow?: number;
  offset: number;
  autoPlay: boolean;
  replayEnabled: boolean;
  liveIsGrowing: boolean;
  playback: Playback;
  timeline?: ReturnType<typeof createCameraTimeline>;
}

function updateTimeline(clock: Clock) {
  const { playback, startAt } = clock;
  clock.timeline = clock.replayEnabled && playback.playing
    ? createCameraTimeline(clock.script, {
      from: playback.position,
      rate: playback.rate,
      availableFrom: startAt === undefined ? Infinity : playback.anchoredAt - startAt,
      waitForCelebration: clock.liveIsGrowing,
    })
    : undefined;
}

function cameraFrame(clock: Clock, now: number): CameraFrame {
  if (clock.startAt !== undefined && now < clock.startAt) return waitingFrame;
  if (clock.timeline) return clock.timeline(now - clock.playback.anchoredAt);
  const position = playbackPosition(clock.playback, clock.script.durationMs, now, clock.startAt);
  return { liveTimeMs: position, sceneTimeMs: position };
}

const waitingFrame: CameraFrame = { liveTimeMs: -1, sceneTimeMs: -1 };

function snapshot(clock: Clock, now: number) {
  const { playback, script, startAt } = clock;
  const frame = cameraFrame(clock, now);
  const position = Math.max(0, frame.liveTimeMs);
  const limit = startAt === undefined ? script.durationMs : livePosition(script.durationMs, startAt, now);
  return {
    position,
    replayGoal: frame.replayGoal,
    limit,
    waiting: startAt !== undefined && now < startAt,
    playing: playback.playing && (position < script.durationMs || !!frame.replayGoal),
    rate: playback.rate,
    followingLive: playback.followingLive && !frame.replayGoal && position === limit,
  };
}

/** startAt, Unix başlangıç zamanı (milisaniye). Verilmezse senaryo yerel olarak oynar. */
export function useMatchClock(script: MatchScript, { startAt, serverNow, autoPlay = true, goalReplays = false, liveIsGrowing = false }: {
  startAt?: number; serverNow?: number; autoPlay?: boolean; goalReplays?: boolean; liveIsGrowing?: boolean;
} = {}) {
  const clock = useRef<Clock>(null);
  const [published, setPublished] = useState<{ clock: Clock; value: ReturnType<typeof snapshot> }>();
  const current = published?.clock.script === script && published.clock.startAt === startAt
    && published.clock.serverNow === serverNow ? published.value : undefined;
  const { durationMs } = script;

  useEffect(() => {
    const previous = clock.current;
    const samePlayback = previous?.startAt === startAt && previous?.autoPlay === autoPlay
      && (previous.script === script || (startAt !== undefined && previous.script.matchId === script.matchId));
    const offset = samePlayback ? previous.offset : serverNow === undefined ? 0 : serverNow - Date.now();
    const now = Date.now() + offset;
    const live = startAt === undefined ? 0 : Math.max(0, now - startAt);
    const active: Clock = {
      script, startAt, serverNow, offset, autoPlay, replayEnabled: goalReplays, liveIsGrowing,
      playback: samePlayback ? previous.playback : {
        position: live, anchoredAt: Math.max(now, startAt ?? now), rate: 1,
        playing: autoPlay, followingLive: startAt !== undefined,
      },
    };
    if (samePlayback && previous.replayEnabled !== goalReplays) {
      const position = Math.max(0, cameraFrame(previous, now).liveTimeMs);
      active.playback = {
        ...previous.playback, position, anchoredAt: Math.max(now, startAt ?? now),
        followingLive: previous.playback.followingLive && position === Math.min(durationMs, live),
      };
    }
    updateTimeline(active);
    clock.current = active;
    return subscribeToClock(() => publish(active));
  }, [script, durationMs, startAt, serverNow, autoPlay, goalReplays, liveIsGrowing]);

  function publish(active: Clock) {
    const value = snapshot(active, Date.now() + active.offset);
    setPublished((previous) => {
      const old = previous?.value;
      return previous?.clock === active && old
        && old.position === value.position && old.limit === value.limit && old.waiting === value.waiting
        && old.playing === value.playing && old.rate === value.rate && old.followingLive === value.followingLive
        && old.replayGoal === value.replayGoal
        ? previous : { clock: active, value };
    });
  }

  // Kare döngüsü, React'e gönderilen özetten bağımsız olarak güncel zamanı okur.
  const readCameraFrame = useCallback(() => {
    const active = clock.current;
    if (!active || active.script !== script || active.startAt !== startAt || active.serverNow !== serverNow) return waitingFrame;
    return cameraFrame(active, Date.now() + active.offset);
  }, [script, startAt, serverNow]);
  const readPosition = useCallback(() => readCameraFrame().sceneTimeMs, [readCameraFrame]);

  function update(change: (playback: Playback, position: number, now: number) => Partial<Playback>) {
    const active = clock.current;
    if (!active || active.script !== script || active.startAt !== startAt || active.serverNow !== serverNow) return;
    const now = Date.now() + active.offset;
    const position = Math.max(0, cameraFrame(active, now).liveTimeMs);
    active.playback = { ...active.playback, position, anchoredAt: Math.max(now, startAt ?? now),
      ...change(active.playback, position, now) };
    updateTimeline(active);
    publish(active);
  }

  return {
    position: current?.position ?? 0,
    replayGoal: current?.replayGoal,
    limit: current?.limit ?? (startAt === undefined ? durationMs : 0),
    waiting: current?.waiting ?? true,
    playing: current?.playing ?? false,
    rate: current?.rate ?? 1,
    followingLive: current?.followingLive ?? false,
    readPosition,
    readCameraFrame,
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
    goLive: () => update((_, position, now) => ({
      position: startAt === undefined ? position : Math.max(0, now - startAt),
      rate: 1, playing: true, followingLive: true,
    })),
  };
}
