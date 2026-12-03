// İstatistik ekranı için görüntüleme verisi (saf, testli). Hesaplar @futballion/stats'ta.
import { cardTable, teamStats, topScorers, type TeamStatsRow } from "@futballion/stats";
import type { LocalSeason, SeasonClub } from "@/features/season/lib/types";

export type Medal = "gold" | "silver" | "bronze";

export interface PlayerStatRow {
  rank: number;
  playerId: string;
  name: string;
  club: SeasonClub;
  isUser: boolean;
}

export interface ScorerViewRow extends PlayerStatRow {
  goals: number;
  medal: Medal | null;
}

export interface CardViewRow extends PlayerStatRow {
  yellowCards: number;
  redCards: number;
}

export interface TeamViewRow extends TeamStatsRow {
  club: SeasonClub;
}

export type TeamSortKey = "goalsFor" | "goalsAgainst" | "cleanSheets" | "winStreak";
export type SortDirection = "desc" | "asc";

export const SCORER_LIMIT = 20;
const MEDALS: Medal[] = ["gold", "silver", "bronze"];

function lookups(season: LocalSeason) {
  const clubs = new Map(season.clubs.map((c) => [c.id, c]));
  const names = new Map<string, string>();
  for (const players of Object.values(season.players)) {
    for (const p of players) names.set(p.id, `${p.firstName} ${p.lastName}`);
  }
  return { clubs, names };
}

/** Gol krallığı: ilk 20; ilk 3'e madalya. Golü eşit olanlar aynı sırayı paylaşır. */
export function scorerRows(season: LocalSeason, limit = SCORER_LIMIT): ScorerViewRow[] {
  const { clubs, names } = lookups(season);
  const rows: ScorerViewRow[] = [];
  let rank = 0;
  let lastGoals = -1;
  topScorers(season.fixtures, limit).forEach((row, index) => {
    const club = clubs.get(row.clubId);
    if (!club) return;
    if (row.goals !== lastGoals) {
      rank = index + 1;
      lastGoals = row.goals;
    }
    rows.push({
      rank,
      playerId: row.playerId,
      name: names.get(row.playerId) ?? "Bilinmeyen oyuncu",
      club,
      isUser: club.isUser,
      goals: row.goals,
      medal: MEDALS[rank - 1] ?? null,
    });
  });
  return rows;
}

/** Kart sıralaması: önce kırmızı, sonra sarı. Kartları eşit olanlar aynı sırayı paylaşır. */
export function cardRows(season: LocalSeason): CardViewRow[] {
  const { clubs, names } = lookups(season);
  let rank = 0;
  let last = "";
  return cardTable(season.fixtures).flatMap((row, index) => {
    const club = clubs.get(row.clubId);
    if (!club) return [];
    const cards = `${row.redCards}:${row.yellowCards}`;
    if (cards !== last) {
      rank = index + 1;
      last = cards;
    }
    return [{
      rank,
      playerId: row.playerId,
      name: names.get(row.playerId) ?? "Bilinmeyen oyuncu",
      club,
      isUser: club.isUser,
      yellowCards: row.yellowCards,
      redCards: row.redCards,
    }];
  });
}

/** Tüm kulüpler (maç oynamamış olanlar 0 ile), seçilen sütuna göre sıralı. */
export function teamRows(season: LocalSeason, key: TeamSortKey = "goalsFor", direction: SortDirection = "desc"): TeamViewRow[] {
  const stats = new Map(teamStats(season.fixtures).map((r) => [r.clubId, r]));
  const rows = season.clubs.map((club) => ({
    clubId: club.id,
    goalsFor: 0,
    goalsAgainst: 0,
    cleanSheets: 0,
    winStreak: 0,
    ...stats.get(club.id),
    club,
  }));
  return sortTeamRows(rows, key, direction);
}

export function sortTeamRows(rows: readonly TeamViewRow[], key: TeamSortKey, direction: SortDirection): TeamViewRow[] {
  const sign = direction === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => sign * (a[key] - b[key]) || a.club.name.localeCompare(b.club.name, "tr"));
}

/** Aynı sütuna tekrar tıklanınca yön değişir; yeni sütun her zaman büyükten küçüğe başlar. */
export function nextSort(
  current: { key: TeamSortKey; direction: SortDirection },
  clicked: TeamSortKey,
): { key: TeamSortKey; direction: SortDirection } {
  if (current.key !== clicked) return { key: clicked, direction: "desc" };
  return { key: clicked, direction: current.direction === "desc" ? "asc" : "desc" };
}
