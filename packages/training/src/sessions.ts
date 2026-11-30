export const SESSION_DURATIONS = [60, 90, 120] as const;
export const WARMUP_MINUTES = 30;
// Altı maç parçası ve sonuç yayını arasında dört dakikalık adımlar vardır.
export const SEGMENTED_BROADCAST_MINUTES = 6 * 4;
export const DEFAULT_BROADCAST_MINUTES = 15;

const MINUTE = 60_000;

export function matchWindow(kickoff: number, broadcastMinutes = DEFAULT_BROADCAST_MINUTES) {
  return {
    start: kickoff - WARMUP_MINUTES * MINUTE,
    end: kickoff + broadcastMinutes * MINUTE,
  };
}

export function overlapsMatch(start: number, duration: number, kickoff: number, broadcastMinutes?: number) {
  const match = matchWindow(kickoff, broadcastMinutes);
  return start < match.end && start + duration * MINUTE > match.start;
}

export function defaultSessionStart(dayStart: number, kickoffs: readonly number[], broadcastMinutes?: number) {
  for (let step = 0; step < 96; step++) {
    const minute = (300 + step * 15) % 1440;
    const start = dayStart + minute * MINUTE;
    if (kickoffs.every((kickoff) => !overlapsMatch(start, 90, kickoff, broadcastMinutes))) return start;
  }
  return undefined;
}
