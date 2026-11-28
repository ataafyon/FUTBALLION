import { chooseLineup, chooseTactic } from "@futballion/bot-manager";
import { simulateMatchWithTactics, teamStrength } from "@futballion/engine";
import { buildMatchTeam } from "@futballion/matchday";
import type { Fixture, MatchResult, Player, Tactic, Team } from "@futballion/shared";

export interface MatchClub {
  id: string;
  name: string;
  isBot: boolean;
  players: Player[];
  tactic?: Tactic;
}

export type PlayerState = Pick<Player, "id" | "condition" | "injury" | "suspensionMatches" | "yellowCards">;

export interface MatchdayStore {
  nextDue(now: string): Promise<Fixture | null>;
  loadClub(id: string): Promise<MatchClub>;
  saveMatch(id: string, result: MatchResult, players: PlayerState[]): Promise<boolean>;
}

function prepareSide(club: MatchClub) {
  const side = buildMatchTeam(club, club.players, club.isBot ? undefined : club.tactic);
  const eligible = club.players.filter((player) =>
    !player.injury && player.suspensionMatches === 0 && player.condition >= 40);
  if (club.isBot && eligible.length >= 11) {
    side.team.lineup = chooseLineup(eligible, side.formation ?? "4-4-2");
  }
  return side;
}

// Yerel maç günündeki kondisyon, kart ve sakatlık kuralları.
function updatePlayers(players: Player[], team: Team, result: MatchResult): PlayerState[] {
  const starters = new Set(team.lineup.map(({ id }) => id));
  return players.map((player) => {
    const condition = Math.max(0, Math.min(100, player.condition + (starters.has(player.id) ? -8 : 4)));
    let injuryMatches = Math.max(0, (player.injury?.matchesRemaining ?? 0) - 1);
    let suspensionMatches = Math.max(0, player.suspensionMatches - 1);
    let yellowCards = player.yellowCards;
    for (const event of result.events) {
      if (event.teamId !== team.id || event.playerId !== player.id) continue;
      if (event.type === "injury") injuryMatches = Math.max(injuryMatches, event.matchesOut ?? 1);
      if (event.type === "red") suspensionMatches = Math.max(suspensionMatches, event.matchesOut ?? 1);
      if (event.type === "yellow") {
        yellowCards++;
        if (yellowCards % 5 === 0) suspensionMatches++;
      }
    }
    return {
      id: player.id, condition, suspensionMatches, yellowCards,
      injury: injuryMatches ? { matchesRemaining: injuryMatches } : null,
    };
  });
}

export function playFixture(fixture: Fixture, home: MatchClub, away: MatchClub) {
  const homeSide = prepareSide(home);
  const awaySide = prepareSide(away);
  const homeRatings = teamStrength(homeSide.team);
  const homeStrength = (homeRatings.attack + homeRatings.defense) / 2;
  const awayRatings = teamStrength(awaySide.team);
  const awayStrength = (awayRatings.attack + awayRatings.defense) / 2;
  if (home.isBot) homeSide.instructions = chooseTactic(homeStrength, awayStrength, fixture.seed);
  if (away.isBot) awaySide.instructions = chooseTactic(awayStrength, homeStrength, fixture.seed ^ 1);
  const result = simulateMatchWithTactics(homeSide, awaySide, fixture.seed);
  return {
    result,
    players: [
      ...updatePlayers(home.players, homeSide.team, result),
      ...updatePlayers(away.players, awaySide.team, result),
    ],
  };
}

export async function runMatchday(store: MatchdayStore, now: Date): Promise<number> {
  const cutoff = now.toISOString();
  let played = 0;
  for (;;) {
    const fixture = await store.nextDue(cutoff);
    if (!fixture || fixture.result !== null || Date.parse(fixture.kickoffAt) > now.getTime()) return played;
    const [home, away] = await Promise.all([
      store.loadClub(fixture.homeClubId),
      store.loadClub(fixture.awayClubId),
    ]);
    const { result, players } = playFixture(fixture, home, away);
    if (await store.saveMatch(fixture.id, result, players)) played++;
  }
}
