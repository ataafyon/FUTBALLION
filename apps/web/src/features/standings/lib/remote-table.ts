import type { Fixture, LeagueTier } from "@futballion/shared";
import type { Database } from "../../../lib/supabase/database.types";
import { buildTable, formatRoundLabel, type StandingsView } from "./table";

type Tables = Database["public"]["Tables"];
export type RemoteClub = Pick<Tables["clubs"]["Row"], "id" | "name" | "short_name" | "crest">;
export type RemoteFixture = Database["public"]["Views"]["member_fixtures"]["Row"];

export function buildRemoteStandings(
  clubRows: readonly RemoteClub[],
  fixtureRows: readonly RemoteFixture[],
  managerClubId: string,
  tier: LeagueTier,
  season: number,
  /** Dünyadaki açık lig sayısı; en alt ligde düşme bölgesi gösterilmez. */
  tierCount: number,
): StandingsView {
  const clubs = clubRows.map(({ id, name, short_name, crest }) => ({
    id,
    name,
    shortName: short_name,
    crest,
    isUser: id === managerClubId,
  }));
  const clubIds = new Set(clubs.map(({ id }) => id));
  const fixtures = fixtureRows.flatMap((row): Fixture[] => {
    if (!row.result || row.season !== season ||
        !clubIds.has(row.home_club_id) || !clubIds.has(row.away_club_id)) return [];

    return [{
      id: row.id,
      leagueId: row.league_id,
      season: row.season,
      round: row.round,
      kickoffAt: row.kickoff_at,
      homeClubId: row.home_club_id,
      awayClubId: row.away_club_id,
      seed: 0, // istemci maçın seed'ini asla bilmez (adil oyun)
      result: row.result,
    }];
  });

  const lastPlayedRound = fixtures.reduce((latest, { round }) => Math.max(latest, round), 0);
  return {
    clubs,
    table: buildTable(clubs, fixtures, tier, tierCount),
    tier,
    season,
    roundLabel: formatRoundLabel(lastPlayedRound, ""),
  };
}
