import {
  MATCH_FALLBACK_WINDOWS,
  MATCH_SLOT_MINUTES,
  MATCH_WINDOWS,
  MAX_CONCURRENT_LEAGUE_MATCHES,
} from "@futballion/shared";

const MINUTES_PER_HOUR = 60;
const AFTERNOON_START = 15 * MINUTES_PER_HOUR;
// Aynı tur gününde bir sonraki maç 48 saat sonra en fazla 12 saat erkene gelebilir.
const MAX_DAILY_SPAN = 12 * MINUTES_PER_HOUR;

export function selectKickoffSlots(matchesPerDay: number) {
  const requiredPerPeriod = Math.ceil(matchesPerDay / 2);
  for (const capacity of [MAX_CONCURRENT_LEAGUE_MATCHES, MAX_CONCURRENT_LEAGUE_MATCHES + 1]) {
    for (const windows of [MATCH_WINDOWS, ...MATCH_FALLBACK_WINDOWS]) {
      const slots = windows.flatMap(([start, end]) =>
        Array.from({ length: (end - start) / MATCH_SLOT_MINUTES }, (_, index) => start + index * MATCH_SLOT_MINUTES),
      ).filter((minute) => minute - windows[0]![0] <= MAX_DAILY_SPAN);
      const afternoonStart = windows[1]?.[0] ?? AFTERNOON_START;
      const morning = slots.filter((minute) => minute < afternoonStart);
      const afternoon = slots.filter((minute) => minute >= afternoonStart);
      if (Math.min(morning.length, afternoon.length) * capacity >= requiredPerPeriod) {
        return { periods: [morning, afternoon] as const, capacity };
      }
    }
  }
  throw new Error("Maçlar dinlenme süresini koruyan saatlere sığmıyor.");
}
