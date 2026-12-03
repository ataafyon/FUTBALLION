import { FORMATIONS, type Crest, type Formation, type KitColors, type LeagueTier, type MatchResult } from "@futballion/shared";
import { getSlots } from "../../tactics/lib/lineup";
import { buildTable } from "../../standings/lib/table";

/** Kulüp ana sayfası (#564) için sunucudan okunan ham satırlar. */
export type DashboardClubRow = { id: string; name: string; short_name: string; crest: Crest };
export type DashboardFixtureRow = {
  id: string; round: number; kickoff_at: string; kind?: "league" | "cup" | "friendly";
  home_club_id: string; away_club_id: string; result: Pick<MatchResult, "homeGoals" | "awayGoals"> | null;
};
export type DashboardPlayerRow = { id: string; first_name: string; last_name: string; shirt_number: number };
export type DashboardTacticRow = { formation: string; starting_eleven: string[] };

export type DashboardTeam = { id: string; name: string; crest: Crest };

export interface ClubDashboardData {
  club: DashboardTeam & { kit: KitColors };
  nextMatch: { id: string; round: number; kickoffAt: string; kind?: DashboardFixtureRow["kind"]; home: DashboardTeam; away: DashboardTeam } | null;
  lineup: {
    formation: Formation;
    players: { id: string; name: string; shirtNumber: number; keeper: boolean; x: number; y: number }[];
  } | null;
  standings: { position: number; team: DashboardTeam; played: number; points: number; isUser: boolean }[];
  recent: { id: string; home: DashboardTeam; away: DashboardTeam; homeGoals: number; awayGoals: number }[];
}

const STANDINGS_ROWS = 4;
const RECENT_MATCHES = 3;

export function buildClubDashboard({ clubId, kit, tier, clubs, fixtures, players, tactic }: {
  clubId: string;
  kit: KitColors;
  tier: LeagueTier;
  clubs: readonly DashboardClubRow[];
  fixtures: readonly DashboardFixtureRow[];
  players: readonly DashboardPlayerRow[];
  tactic: DashboardTacticRow | null;
}): ClubDashboardData | null {
  const teams = new Map(clubs.map(({ id, name, crest }) => [id, { id, name, crest }]));
  const own = teams.get(clubId);
  if (!own) return null;
  const team = (id: string) => teams.get(id);

  const season = fixtures.filter(({ round, kind, home_club_id, away_club_id }) =>
    round > 0 && kind !== "friendly" && teams.has(home_club_id) && teams.has(away_club_id));
  const league = season.filter(({ kind }) => kind !== "cup");
  const mine = season.filter(({ home_club_id, away_club_id }) => home_club_id === clubId || away_club_id === clubId);
  const byKickoff = (a: DashboardFixtureRow, b: DashboardFixtureRow) =>
    Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at) || a.id.localeCompare(b.id);

  const next = mine.filter(({ result }) => !result).sort(byKickoff)[0];
  const played = league.filter(({ result }) => result);

  const table = buildTable(
    clubs.map(({ id, name, short_name }) => ({ id, name, shortName: short_name })),
    played.map((row) => ({
      id: row.id, leagueId: "", season: 0, round: row.round, kickoffAt: row.kickoff_at,
      homeClubId: row.home_club_id, awayClubId: row.away_club_id, seed: 0,
      result: { homeTeamId: row.home_club_id, awayTeamId: row.away_club_id, events: [], ...row.result! },
    })),
    tier,
  );
  const shown = table.filter((row, index) => index < STANDINGS_ROWS || row.clubId === clubId);

  return {
    club: { ...own, kit },
    nextMatch: next ? {
      id: next.id, round: next.round, kind: next.kind, kickoffAt: next.kickoff_at,
      home: team(next.home_club_id)!, away: team(next.away_club_id)!,
    } : null,
    lineup: buildLineup(tactic, players),
    standings: shown.map(({ position, clubId: id, played: count, points }) => ({
      position, team: team(id)!, played: count, points, isUser: id === clubId,
    })),
    recent: mine.filter(({ result, kind }) => result && kind !== "cup").sort(byKickoff).reverse().slice(0, RECENT_MATCHES)
      .map(({ id, home_club_id, away_club_id, result }) => ({
        id, home: team(home_club_id)!, away: team(away_club_id)!,
        homeGoals: result!.homeGoals, awayGoals: result!.awayGoals,
      })),
  };
}

function buildLineup(tactic: DashboardTacticRow | null, players: readonly DashboardPlayerRow[]) {
  const formation = FORMATIONS.find((value) => value === tactic?.formation);
  if (!tactic || !formation) return null;
  const squad = new Map(players.map((player) => [player.id, player]));
  const slots = getSlots(formation);
  const placed = slots.flatMap(({ role, x, y }, index) => {
    const player = squad.get(tactic.starting_eleven[index] ?? "");
    return player ? [{
      id: player.id, name: `${player.first_name} ${player.last_name}`,
      shirtNumber: player.shirt_number, keeper: role === "GK", x, y,
    }] : [];
  });
  return placed.length ? { formation, players: placed } : null;
}
