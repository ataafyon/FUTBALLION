import { matchWindow, SEGMENTED_BROADCAST_MINUTES } from "@futballion/training";
import type { TrainingPlan } from "../../server-training/lib/development";

export type Session = TrainingPlan & {
  id: string;
  starts_at: string;
  duration: number;
  player_ids: string[];
};

export type Schedule = TrainingPlan & {
  weekdays: number[];
  start_minute: number | null;
  duration: number;
  player_ids: string[];
};

export type Calendar = {
  sessions: Session[];
  schedule: Schedule;
  matches: { id: string; kickoff_at: string; name: string }[];
  players: { id: string; first_name: string; last_name: string; position?: string | null }[];
};

export const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
export const SHORT_DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit",
});
const timeFormatter = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", timeStyle: "short" });

export function localDay(date: Date | number) {
  const parts = dateFormatter.formatToParts(date);
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addDays(day: string, count: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function weekStart(date: Date) {
  const day = localDay(date);
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

export function slotTime(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

export function localTime(timestamp: number) {
  return timeFormatter.format(timestamp);
}

export function calendarMatch(kickoff: string) {
  const start = Date.parse(kickoff);
  const window = matchWindow(start, SEGMENTED_BROADCAST_MINUTES);
  return { kickoff: localTime(start), warmup: localTime(window.start), end: localTime(window.end) };
}
