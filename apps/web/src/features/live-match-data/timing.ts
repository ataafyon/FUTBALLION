export function getMatchTiming(kickoffMs: number, durationMs: number, nowMs: number) {
  const elapsedMs = nowMs - kickoffMs;
  return {
    phase: elapsedMs < 0 ? "scheduled" : elapsedMs < durationMs ? "live" : "finished",
    playbackMs: Math.max(0, Math.min(elapsedMs, durationMs)),
    countdownMs: Math.max(0, -elapsedMs),
  } as const;
}

export function liveMatchHref(id: string, kickoffMs: number, durationMs: number, nowMs: number) {
  return getMatchTiming(kickoffMs, durationMs, nowMs).phase === "live"
    ? `/mac/${encodeURIComponent(id)}/canli`
    : null;
}
