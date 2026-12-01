import { LIVE_MATCH_OPENS_BEFORE_MS } from "@futballion/shared";

export const LIVE_MATCH_OPENING_MESSAGE = "Canlı izleme maç saatinden 5 dakika önce açılır.";

export function liveMatchOpensAt(kickoffMs: number) {
  return kickoffMs - LIVE_MATCH_OPENS_BEFORE_MS;
}

export function getMatchTiming(kickoffMs: number, durationMs: number, nowMs: number) {
  const elapsedMs = nowMs - kickoffMs;
  return {
    phase: nowMs < liveMatchOpensAt(kickoffMs) ? "closed"
      : elapsedMs < 0 ? "scheduled"
      : elapsedMs < durationMs ? "live" : "finished",
    playbackMs: Math.max(0, Math.min(elapsedMs, durationMs)),
    countdownMs: Math.max(0, -elapsedMs),
  } as const;
}

export function liveMatchHref(id: string, kickoffMs: number, nowMs: number, hasResult = false) {
  return hasResult || nowMs >= liveMatchOpensAt(kickoffMs)
    ? `/mac/${encodeURIComponent(id)}/canli`
    : null;
}
