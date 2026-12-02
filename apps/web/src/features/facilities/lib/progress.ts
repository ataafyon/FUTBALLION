import { upgradeDurationDays } from "@futballion/facilities";

const DAY_MS = 86_400_000;

export function constructionProgress(level: number, deadline: string, now: Date) {
  const remainingMs = Math.max(0, Date.parse(deadline) - now.getTime());
  const durationMs = upgradeDurationDays(level + 1) * DAY_MS;
  const percent = Math.floor(Math.max(0, 1 - remainingMs / durationMs) * 100);
  const seconds = Math.ceil(remainingMs / 1000);
  const days = Math.floor(seconds / 86_400);
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  return { percent, remaining: days > 0 ? `${days} gün ${clock}` : clock };
}
