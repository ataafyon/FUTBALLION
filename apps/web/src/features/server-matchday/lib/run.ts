import { chooseTactic, selectFormation, toSimulationLineup } from "@futballion/bot-manager";
import { simulateMatchWithTactics, teamStrength, type MatchSide } from "@futballion/engine";
import type { Fixture, MatchResult, Player, Tactic, Team } from "@futballion/shared";
import { resolveMatchTactic } from "./lineup";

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

export function prepareSide(club: MatchClub) {
  const squad = club.players.filter((player) => player.clubId === club.id);
  const tactic = club.isBot ? undefined : resolveMatchTactic(club.id, squad, club.tactic);
  const byId = new Map(squad.map((player) => [player.id, player]));
  const { formation, slots } = tactic
    ? { formation: tactic.formation, slots: tactic.startingEleven.map((id) => byId.get(id)) }
    : selectFormation(squad);
  const side: MatchSide = {
    team: { id: club.id, name: club.name, lineup: toSimulationLineup(slots, formation) },
    formation,
    instructions: tactic?.instructions,
  };
  return { side, useBotTactic: !tactic };
}

// Yerel maç günündeki kondisyon, kart ve sakatlık kuralları.
function updatePlayers(players: Player[], team: Team, result: MatchResult): PlayerState[] {
  const starters = new Set(team.lineup.flatMap(({ id }) => [id]));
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

function strength(team: Team): number {
  const ratings = teamStrength(team);
  return (ratings.attack + ratings.defense) / 2;
}

/**
 * Rakibin herkesin görebildiği kadrosundan tahmini güç (GAME_DESIGN §0: botların fazladan bilgisi yok).
 * Rakibin kaydettiği taktik ve ilk 11'i gizlidir; bu yüzden taktik verilmeden en iyi 11 tahmin edilir.
 */
export function publicStrength(club: MatchClub): number {
  return strength(prepareSide({ ...club, tactic: undefined }).side.team);
}

/** Botun kendi zarı: maç seed'inden bağımsız, fikstür ve kulüpten türetilir (FNV-1a, deterministik). */
export function botTacticSeed(fixtureId: string, clubId: string): number {
  let hash = 0x811c9dc5;
  for (const char of `${fixtureId}|${clubId}`) {
    hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193) >>> 0;
  }
  return hash;
}

/** Bot taktiği: kendi ilk 11'inin gücü, rakibin görünür kadrosu ve botun kendi zarı. */
export function botInstructions(fixture: Pick<Fixture, "id">, bot: MatchClub, botTeam: Team, opponent: MatchClub) {
  return chooseTactic(strength(botTeam), publicStrength(opponent), botTacticSeed(fixture.id, bot.id));
}

export function playFixture(fixture: Fixture, home: MatchClub, away: MatchClub) {
  const { side: homeSide, useBotTactic: useHomeBotTactic } = prepareSide(home);
  const { side: awaySide, useBotTactic: useAwayBotTactic } = prepareSide(away);
  if (useHomeBotTactic) homeSide.instructions = botInstructions(fixture, home, homeSide.team, away);
  if (useAwayBotTactic) awaySide.instructions = botInstructions(fixture, away, awaySide.team, home);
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
