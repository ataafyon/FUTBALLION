import { MATCH_TIMEZONE, SEASON_BREAK_DAYS, type Fixture } from "@futballion/shared";
import { generateFixtures } from "./fixtures";
import { createRng } from "./rng";

export interface ClubLeague {
  clubId: string;
  leagueId: string;
}

/** Yeni sezon, biten sezonun son maç gününden SEASON_BREAK_DAYS gün sonra başlar (İstanbul tarihi). */
export function nextSeasonStartDate(lastKickoff: Date): string {
  const localDate = new Intl.DateTimeFormat("sv-SE", { timeZone: MATCH_TIMEZONE }).format(lastKickoff);
  const start = new Date(`${localDate}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() + SEASON_BREAK_DAYS);
  return start.toISOString().slice(0, 10);
}

/** Sunucunun bildirdiği yeni lig dağılımından her lig için çift devreli fikstür üretir. */
export function planNextSeasonFixtures({ clubLeagues, season, startDate, seed }: {
  clubLeagues: readonly ClubLeague[];
  season: number;
  startDate: string;
  seed: number;
}): Fixture[] {
  const clubsByLeague = new Map<string, string[]>();
  for (const { clubId, leagueId } of clubLeagues) {
    clubsByLeague.set(leagueId, [...(clubsByLeague.get(leagueId) ?? []), clubId]);
  }
  const rng = createRng(seed);
  return [...clubsByLeague.keys()].sort().flatMap((leagueId) => generateFixtures({
    leagueId,
    clubIds: clubsByLeague.get(leagueId)!.sort(),
    season,
    startDate,
    seed: Math.floor(rng() * 0x100000000),
  }));
}
