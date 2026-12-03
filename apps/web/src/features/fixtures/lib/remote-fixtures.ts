import type { Fixture } from "@futballion/shared";
import type { Database } from "../../../lib/supabase/database.types";

type Tables = Database["public"]["Tables"];
type FixtureRow = Database["public"]["Views"]["member_fixtures"]["Row"];
type ClubRow = Pick<Tables["clubs"]["Row"], "id" | "name" | "short_name" | "crest">;

export type FixtureClub = {
  id: string;
  name: string;
  shortName: string;
  crest: ClubRow["crest"];
  isUser: boolean;
};

export type ScheduleFixture = Fixture & { kind?: FixtureRow["kind"] };

export function toFixture(row: FixtureRow): ScheduleFixture {
  return {
    id: row.id,
    leagueId: row.league_id,
    season: row.season,
    round: row.round,
    kickoffAt: row.kickoff_at,
    homeClubId: row.home_club_id,
    awayClubId: row.away_club_id,
    seed: 0, // istemci maçın seed'ini asla bilmez (adil oyun)
    result: row.result,
    ...(row.kind && { kind: row.kind }),
  };
}

export function toFixtureClub(row: ClubRow, userClubId: string): FixtureClub {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    crest: row.crest,
    isUser: row.id === userClubId,
  };
}

export function toRemoteSchedule(season: number, rows: readonly FixtureRow[], clubs: readonly ClubRow[], userClubId: string) {
  const fixtures = rows.map(toFixture);
  const league = fixtures.filter(({ kind }) => !kind || kind === "league");
  const rounds = [...new Set(league.map((fixture) => fixture.round))].sort((a, b) => a - b);
  const nextRound = league.reduce<number | null>((next, fixture) => {
    if (fixture.result) return next;
    return next === null ? fixture.round : Math.min(next, fixture.round);
  }, null);

  return { season, fixtures, rounds, nextRound, clubs: clubs.map((club) => toFixtureClub(club, userClubId)) };
}

export type RemoteSchedule = ReturnType<typeof toRemoteSchedule> & { serverNowMs?: number };
