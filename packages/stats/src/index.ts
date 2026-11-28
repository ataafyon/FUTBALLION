import type { Fixture, MatchEvent, MatchResult } from "@futballion/shared";

interface PlayerEntry {
  playerId: string;
  clubId: string;
}

export interface ScorerRow extends PlayerEntry {
  goals: number;
}

export interface CardRow extends PlayerEntry {
  yellowCards: number;
  redCards: number;
}

export interface TeamStatsRow {
  clubId: string;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  /** Sezon içinde ulaşılan en uzun galibiyet serisi. */
  winStreak: number;
}

function tallyPlayerEvents<Row extends PlayerEntry>(
  fixtures: readonly Fixture[],
  eventTypes: readonly MatchEvent["type"][],
  initialize: (player: PlayerEntry) => Row,
  record: (row: Row, event: MatchEvent) => void,
): Row[] {
  const rows = new Map<string, Row>();

  for (const { homeClubId, awayClubId, result } of fixtures) {
    if (result === null) continue;
    const clubByTeam = new Map([
      [result.homeTeamId, homeClubId],
      [result.awayTeamId, awayClubId],
    ]);
    for (const event of result.events) {
      const { playerId } = event;
      if (!playerId || !eventTypes.includes(event.type)) continue;

      const clubId = clubByTeam.get(event.teamId);
      if (clubId === undefined) continue;

      const key = JSON.stringify([playerId, clubId]);
      const row = rows.get(key) ?? initialize({ playerId, clubId });
      record(row, event);
      rows.set(key, row);
    }
  }

  return [...rows.values()];
}

function comparePlayers(a: PlayerEntry, b: PlayerEntry): number {
  return a.playerId.localeCompare(b.playerId, "en") || a.clubId.localeCompare(b.clubId, "en");
}

/** Bir oyuncunun her kulüpte attığı goller ayrı satırda gösterilir. */
export function topScorers(fixtures: readonly Fixture[], limit: number): ScorerRow[] {
  return tallyPlayerEvents(
    fixtures,
    ["goal"],
    (player) => ({ ...player, goals: 0 }),
    (row) => { row.goals++; },
  )
    .sort((a, b) => b.goals - a.goals || comparePlayers(a, b))
    .slice(0, Math.max(0, limit));
}

/** Önce kırmızı kart, eşitlikte sarı kart sayısına göre sıralanır. */
export function cardTable(fixtures: readonly Fixture[]): CardRow[] {
  return tallyPlayerEvents(
    fixtures,
    ["yellow", "red"],
    (player) => ({ ...player, yellowCards: 0, redCards: 0 }),
    (row, event) => {
      if (event.type === "yellow") row.yellowCards++;
      else row.redCards++;
    },
  ).sort((a, b) => b.redCards - a.redCards || b.yellowCards - a.yellowCards || comparePlayers(a, b));
}

export function teamStats(fixtures: readonly Fixture[]): TeamStatsRow[] {
  const played = fixtures
    .filter((fixture): fixture is Fixture & { result: MatchResult } => fixture.result !== null)
    .sort((a, b) => a.season - b.season || a.round - b.round || a.id.localeCompare(b.id, "en"));
  const teams = new Map<string, {
    row: TeamStatsRow;
    currentStreak: number;
    season: number;
  }>();

  function record(clubId: string, scored: number, conceded: number, season: number) {
    const team = teams.get(clubId) ?? {
      row: { clubId, goalsFor: 0, goalsAgainst: 0, cleanSheets: 0, winStreak: 0 },
      currentStreak: 0,
      season,
    };

    if (team.season !== season) {
      team.currentStreak = 0;
      team.season = season;
    }
    const { row } = team;
    row.goalsFor += scored;
    row.goalsAgainst += conceded;
    if (conceded === 0) row.cleanSheets++;
    team.currentStreak = scored > conceded ? team.currentStreak + 1 : 0;
    row.winStreak = Math.max(row.winStreak, team.currentStreak);
    teams.set(clubId, team);
  }

  for (const { homeClubId, awayClubId, result, season } of played) {
    record(homeClubId, result.homeGoals, result.awayGoals, season);
    record(awayClubId, result.awayGoals, result.homeGoals, season);
  }

  return [...teams.values()].map(({ row }) => row)
    .sort((a, b) => b.goalsFor - a.goalsFor || a.clubId.localeCompare(b.clubId, "en"));
}
