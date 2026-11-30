import { chooseTactic, isAvailable, naturalRole, selectFormation, toSimulationLineup } from "@futballion/bot-manager";
import {
  createMatchState, finishMatch, ratingFromAttributes, simulateMatchWithTactics, simulateSegment, teamStrength,
  type MatchSide, type MatchState, type SegmentIntervention, type SimulationEvent,
} from "@futballion/engine";
import { DEFAULT_TEAM_INSTRUCTIONS, type Fixture, type MatchResult, type Player, type Tactic, type Team } from "@futballion/shared";
import { resolveMatchTactic } from "./lineup";

export interface MatchClub {
  id: string;
  name: string;
  isBot: boolean;
  players: Player[];
  tactic?: Tactic;
}

export type PlayerState = Pick<Player, "id" | "condition" | "injury" | "suspensionMatches" | "yellowCards">;

type Squad = Pick<MatchClub, "isBot" | "players">;

export interface Checkpoint {
  state: MatchState;
  home: Squad;
  away: Squad;
  events: SimulationEvent[];
}

export interface DueMatch extends Fixture {
  previous?: Checkpoint;
  homeChange?: SegmentIntervention;
  awayChange?: SegmentIntervention;
}

export interface MatchdayStore {
  nextDue(now: string): Promise<DueMatch | null>;
  /** Maç gününün antrenmanını uygular (GAME_DESIGN §7). Kadrolar bundan SONRA yüklenir. */
  train?(fixture: DueMatch): Promise<void>;
  loadClub(id: string): Promise<MatchClub>;
  saveSegment(id: string, segment: number, state: Checkpoint, events: SimulationEvent[]): Promise<boolean>;
  saveMatch(id: string, result: MatchResult, players: PlayerState[]): Promise<boolean>;
}

export function prepareSide(club: MatchClub) {
  const squad = club.players.filter((player) => player.clubId === club.id);
  const tactic = club.isBot ? undefined : resolveMatchTactic(club.id, squad, club.tactic);
  const byId = new Map(squad.map((player) => [player.id, player]));
  const { formation, slots } = tactic
    ? { formation: tactic.formation, slots: tactic.startingEleven.map((id) => byId.get(id)) }
    : selectFormation(squad);
  const starters = new Set(slots.map((player) => player?.id));
  const reserves = tactic
    ? tactic.substitutes.flatMap((id) => byId.get(id) ?? [])
    : squad.filter((player) => !starters.has(player.id) && isAvailable(player))
      .sort((a, b) => Number(b.position === "GK") - Number(a.position === "GK") ||
        a.shirtNumber - b.shirtNumber || a.id.localeCompare(b.id)).slice(0, 7);
  const side: MatchSide = {
    team: {
      id: club.id, name: club.name, lineup: toSimulationLineup(slots, formation),
      substitutionPlan: tactic?.substitutionPlan,
      substitutes: reserves.map((player) => ({
        id: player.id,
        name: player.firstName + " " + player.lastName,
        number: player.shirtNumber,
        position: player.position,
        role: naturalRole(player),
        rating: ratingFromAttributes(player.position, player.attributes),
        condition: player.condition,
        age: player.age,
        attributes: player.attributes,
      })),
    },
    formation,
    instructions: tactic?.instructions,
  };
  return { side, useBotTactic: !tactic };
}

// Yerel maç günündeki kondisyon, kart ve sakatlık kuralları.
function updatePlayers(players: Player[], team: Team, result: MatchResult): PlayerState[] {
  const starters = new Set(team.lineup.flatMap((player) => player ? [player.id] : []));
  return players.map((player) => {
    const minutes = result.playerMinutes?.[player.id] ?? 0;
    const change = starters.has(player.id) ? -8 : minutes > 0 ? -Math.ceil(8 * minutes / 90) : 4;
    const condition = Math.max(0, Math.min(100, player.condition + change));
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

function kickoffSides(fixture: Fixture, home: MatchClub, away: MatchClub) {
  const { side: homeSide, useBotTactic: useHomeBotTactic } = prepareSide(home);
  const { side: awaySide, useBotTactic: useAwayBotTactic } = prepareSide(away);
  if (useHomeBotTactic) homeSide.instructions = botInstructions(fixture, home, homeSide.team, away);
  if (useAwayBotTactic) awaySide.instructions = botInstructions(fixture, away, awaySide.team, home);
  return { homeSide, awaySide };
}

function completeFixture(result: MatchResult, homeSide: MatchSide, awaySide: MatchSide, home: Squad, away: Squad) {
  const savedLineup = (side: MatchSide) => ({
    formation: side.formation ?? "4-4-2" as const,
    playerIds: Array.from(side.team.lineup, (player) => player?.id ?? null),
  });
  result.lineups = { home: savedLineup(homeSide), away: savedLineup(awaySide) };
  result.playerNames = Object.fromEntries([homeSide, awaySide].flatMap(({ team }) =>
    [...team.lineup.flatMap((player) => player ? [player] : []), ...(team.substitutes ?? [])]
      .filter(({ id }) => Object.hasOwn(result.playerMinutes ?? {}, id))
      .map(({ id, name }) => [id, name])));
  return {
    result,
    players: [
      ...updatePlayers(home.players, homeSide.team, result),
      ...updatePlayers(away.players, awaySide.team, result),
    ],
  };
}

export function playFixture(fixture: Fixture, home: MatchClub, away: MatchClub) {
  const { homeSide, awaySide } = kickoffSides(fixture, home, away);
  const result = simulateMatchWithTactics(homeSide, awaySide, fixture.seed);
  return completeFixture(result, homeSide, awaySide, home, away);
}

function startFixture(fixture: Fixture, home: MatchClub, away: MatchClub): Checkpoint {
  const { homeSide, awaySide } = kickoffSides(fixture, home, away);
  return {
    state: createMatchState(homeSide, awaySide, fixture.seed), events: [],
    home: { isBot: home.isBot, players: home.players },
    away: { isBot: away.isBot, players: away.players },
  };
}

function segmentChange(bot: boolean, trailing: boolean, side: MatchSide, change: SegmentIntervention = {}): SegmentIntervention {
  if (!bot) return change;
  return trailing ? { instructions: { ...(side.instructions ?? DEFAULT_TEAM_INSTRUCTIONS), style: "attacking" } } : {};
}

export async function runMatchday(store: MatchdayStore, now: Date): Promise<number> {
  const cutoff = now.toISOString();
  let played = 0;
  for (;;) {
    const fixture = await store.nextDue(cutoff);
    if (!fixture || fixture.result !== null || Date.parse(fixture.kickoffAt) > now.getTime()) return played;
    let checkpoint = fixture.previous;
    if (!checkpoint) {
      // Antrenman kulüp başına günde bir kez, ilk parçadan önce uygulanır; tekrar denemede çift sayılmaz.
      await store.train?.(fixture);
      const [home, away] = await Promise.all([store.loadClub(fixture.homeClubId), store.loadClub(fixture.awayClubId)]);
      checkpoint = startFixture(fixture, home, away);
    }
    const { state, events: history, home, away } = checkpoint;
    if (state.minute === 90) {
      const { result, players } = completeFixture(finishMatch(state, history), state.home, state.away, home, away);
      if (await store.saveMatch(fixture.id, result, players)) played++;
      continue;
    }
    const segment = state.minute / 15 + 1;
    const { events, nextState } = simulateSegment(
      state,
      segmentChange(home.isBot, state.homeState.goals < state.awayState.goals, state.home, fixture.homeChange),
      segmentChange(away.isBot, state.awayState.goals < state.homeState.goals, state.away, fixture.awayChange),
      segment,
    );
    await store.saveSegment(fixture.id, segment, { state: nextState, home, away, events: [...history, ...events] }, events);
  }
}
