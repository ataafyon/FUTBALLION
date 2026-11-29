export type WaitlistEntry = {
  world_id: string;
  world_name: string;
  season_number: number;
  kickoff_at: string | null;
};

const DAY_MS = 86_400_000;

export function hasSeasonStarted(firstKickoff: number, now: number): boolean {
  return firstKickoff <= now;
}

export function waitlistSeasonText(entry: Pick<WaitlistEntry, "season_number" | "kickoff_at">, now: number): string {
  const season = `${entry.season_number}. sezon`;
  const kickoff = entry.kickoff_at === null ? NaN : Date.parse(entry.kickoff_at);
  if (!Number.isFinite(kickoff)) return `${season} için başlangıç tarihi henüz belli değil.`;
  if (hasSeasonStarted(kickoff, now)) return `${season} başladı.`;
  return `${season} ${Math.ceil((kickoff - now) / DAY_MS)} gün içinde başlıyor.`;
}
