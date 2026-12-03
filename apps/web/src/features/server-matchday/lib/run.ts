import { arrangeSlots, chooseTactic, isAvailable, naturalRole, selectFormation, toSimulationLineup } from "@futballion/bot-manager";
import {
  createMatchState, finishMatch, ratingFromAttributes, simulateExtraTime, simulateHalf, simulateKnockoutMatch,
  simulateMatchWithTactics, simulateSegment, teamStrength,
  type MatchSide, type MatchState, type SegmentIntervention, type SimulationEvent,
} from "@futballion/engine";
import { conditionRecoveryBonus, injuryRecoveryMultiplier } from "@futballion/facilities";
import { clampEnergy, energyAt, matchEnergyCost, DEFAULT_TEAM_INSTRUCTIONS, FACILITY_MIN_LEVEL, type Fixture, type MatchResult, type Player, type Tactic, type Team } from "@futballion/shared";
import { prepareBroadcast, type HalfBroadcast } from "./broadcast";
import { resolveMatchTactic } from "./lineup";
import type { TrainingMatchResult } from "../../match-report/lib/training-absences";

export interface MatchClub {
  id: string;
  name: string;
  isBot: boolean;
  players: Player[];
  tactic?: Tactic;
  soldPlayerIds?: ReadonlySet<string>;
  /** Maç sonrası oyuncu durumunu etkileyen tesis seviyeleri; yoksa 1. seviye sayılır. */
  facilityLevels?: FacilityLevels;
}

export interface FacilityLevels {
  physioClinic: number;
  fitnessCenter: number;
}

export type PlayerState = Pick<Player, "id" | "condition" | "injury" | "suspensionMatches" | "yellowCards"> & {
  conditionChange: number;
  conditionUpdatedAt?: string;
};

type Squad = Pick<MatchClub, "isBot" | "players" | "facilityLevels">;

export interface Checkpoint {
  state: MatchState;
  home: Squad;
  away: Squad;
  events: SimulationEvent[];
  trainingAbsences?: Record<string, string>;
}

export interface DueMatch extends Fixture {
  previous?: Checkpoint;
  twoHalves?: boolean;
  homeChange?: SegmentIntervention;
  awayChange?: SegmentIntervention;
  /** Dostluk maçı (#474): puan durumuna girmez, ceza ve sakatlık sayacını azaltmaz. */
  friendly?: boolean;
  /** Kupa maçı: tarafsız saha; berabere biterse uzatma ve penaltı atışları. */
  knockout?: boolean;
}

export interface MatchdayStore {
  nextDue(now: string, fixtureId?: string): Promise<DueMatch | null>;
  train?(cutoff: string): Promise<void>;
  lockTraining?(fixture: DueMatch): Promise<Record<string, string> | undefined>;
  loadClub(id: string): Promise<MatchClub>;
  saveSegment(id: string, segment: number, state: Checkpoint, events: SimulationEvent[], broadcast?: HalfBroadcast): Promise<boolean>;
  secondHalfStarted?(id: string): Promise<boolean>;
  saveMatch(id: string, result: TrainingMatchResult, players: PlayerState[]): Promise<boolean>;
}

export function prepareSide(club: MatchClub, trainingAbsences: ReadonlySet<string> = new Set()) {
  const squad = club.players.filter((player) => player.clubId === club.id);
  const tactic = club.isBot ? undefined
    : resolveMatchTactic(club.id, squad, club.tactic, trainingAbsences, club.soldPlayerIds);
  const available = squad.filter((player) => !trainingAbsences.has(player.id));
  const byId = new Map(squad.map((player) => [player.id, player]));
  const { formation, slots } = tactic
    ? { formation: tactic.formation, slots: tactic.startingEleven.map((id) => id ? byId.get(id) : undefined) }
    : selectFormation(available);
  const starters = new Set(slots.map((player) => player?.id));
  const reserves = tactic
    ? tactic.substitutes.flatMap((id) => byId.get(id) ?? [])
    : available.filter((player) => !starters.has(player.id) && isAvailable(player))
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

// Yerel maç günündeki kondisyon, kart ve sakatlık kuralları; tesis etkileri GAME_DESIGN §10.
// Dostluk maçı (#474): kondisyon ve yeni sakatlık lig maçı gibi işler; mevcut sakatlık ve ceza
// bu maçla azalmaz, kartlar cezaya sayılmaz.
function updatePlayers(players: Player[], team: Team, result: MatchResult, levels?: FacilityLevels, friendly = false): PlayerState[] {
  const injuryMultiplier = injuryRecoveryMultiplier(levels?.physioClinic ?? FACILITY_MIN_LEVEL);
  const served = friendly ? 0 : 1;
  return players.map((player) => {
    const minutes = result.playerMinutes?.[player.id] ?? 0;
    const change = -matchEnergyCost(minutes, player.age);
    const condition = result.playerEnergy?.[player.id] ?? clampEnergy(player.condition + change);
    let injuryMatches = Math.max(0, (player.injury?.matchesRemaining ?? 0) - served);
    let suspensionMatches = Math.max(0, player.suspensionMatches - served);
    let yellowCards = player.yellowCards;
    for (const event of result.events) {
      if (event.teamId !== team.id || event.playerId !== player.id) continue;
      if (event.type === "injury") {
        const matchesOut = Math.max(1, Math.round((event.matchesOut ?? 1) * injuryMultiplier));
        injuryMatches = Math.max(injuryMatches, matchesOut);
      }
      if (friendly) continue;
      if (event.type === "red") suspensionMatches = Math.max(suspensionMatches, event.matchesOut ?? 1);
      if (event.type === "yellow") {
        yellowCards++;
        if (yellowCards % 5 === 0) suspensionMatches++;
      }
    }
    return {
      id: player.id, condition, conditionChange: change, conditionUpdatedAt: player.conditionUpdatedAt,
      suspensionMatches, yellowCards,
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

function kickoffSides(fixture: Fixture, home: MatchClub, away: MatchClub, absences?: Record<string, string>) {
  const unavailable = new Set(Object.keys(absences ?? {}));
  const { side: homeSide, useBotTactic: useHomeBotTactic } = prepareSide(home, unavailable);
  const { side: awaySide, useBotTactic: useAwayBotTactic } = prepareSide(away, unavailable);
  if (useHomeBotTactic) homeSide.instructions = botInstructions(fixture, home, homeSide.team, away);
  if (useAwayBotTactic) awaySide.instructions = botInstructions(fixture, away, awaySide.team, home);
  return { homeSide, awaySide };
}

function completeFixture(result: MatchResult, homeSide: MatchSide, awaySide: MatchSide, home: Squad, away: Squad, friendly = false) {
  result.lineups = initialLineups(homeSide, awaySide);
  result.playerNames = Object.fromEntries([homeSide, awaySide].flatMap(({ team }) =>
    [...team.lineup.flatMap((player) => player ? [player] : []), ...(team.substitutes ?? [])]
      .filter(({ id }) => Object.hasOwn(result.playerMinutes ?? {}, id))
      .map(({ id, name }) => [id, name])));
  return {
    result,
    players: [
      ...updatePlayers(home.players, homeSide.team, result, home.facilityLevels, friendly),
      ...updatePlayers(away.players, awaySide.team, result, away.facilityLevels, friendly),
    ],
  };
}

function initialLineups(homeSide: MatchSide, awaySide: MatchSide) {
  const savedLineup = (side: MatchSide) => ({
    formation: side.formation ?? "4-4-2" as const,
    playerIds: Array.from(side.team.lineup, (player) => player?.id ?? null),
  });
  return { home: savedLineup(homeSide), away: savedLineup(awaySide) };
}

function recoveredClub(club: MatchClub, kickoff: string): MatchClub {
  const bonus = conditionRecoveryBonus(club.facilityLevels?.fitnessCenter ?? FACILITY_MIN_LEVEL);
  return { ...club, players: club.players.map((player) => ({ ...player, condition: energyAt(player, kickoff, bonus) })) };
}

export function playFixture(fixture: Fixture, home: MatchClub, away: MatchClub, knockout = false) {
  home = recoveredClub(home, fixture.kickoffAt);
  away = recoveredClub(away, fixture.kickoffAt);
  const { homeSide, awaySide } = kickoffSides(fixture, home, away);
  const result = knockout ? simulateKnockoutMatch(homeSide, awaySide, fixture.seed)
    : simulateMatchWithTactics(homeSide, awaySide, fixture.seed);
  return completeFixture(result, homeSide, awaySide, home, away);
}

function startFixture(fixture: DueMatch, home: MatchClub, away: MatchClub, trainingAbsences?: Record<string, string>): Checkpoint {
  home = recoveredClub(home, fixture.kickoffAt);
  away = recoveredClub(away, fixture.kickoffAt);
  const { homeSide, awaySide } = kickoffSides(fixture, home, away, trainingAbsences);
  return {
    state: createMatchState(homeSide, awaySide, fixture.seed, false, fixture.knockout === true), events: [],
    trainingAbsences,
    home: { isBot: home.isBot, players: home.players, facilityLevels: home.facilityLevels },
    away: { isBot: away.isBot, players: away.players, facilityLevels: away.facilityLevels },
  };
}

function segmentChange(bot: boolean, trailing: boolean, side: MatchSide, change: SegmentIntervention = {}): SegmentIntervention {
  if (!bot) return change;
  return trailing ? { instructions: { ...(side.instructions ?? DEFAULT_TEAM_INSTRUCTIONS), style: "attacking" } } : {};
}

async function advanceFixture(store: MatchdayStore, fixture: DueMatch) {
  let checkpoint = fixture.previous;
  if (!checkpoint) {
    const absences = await store.lockTraining?.(fixture);
    const [home, away] = await Promise.all([store.loadClub(fixture.homeClubId), store.loadClub(fixture.awayClubId)]);
    checkpoint = startFixture(fixture, home, away, absences);
  }
  const { state: regular, events: regularEvents, home, away } = checkpoint;
  let state = regular;
  let history = regularEvents;
  // Kupa maçı 90 dakika berabere bittiyse uzatma oynanır; yine berabereyse finishMatch penaltı atışlarını ekler.
  if (fixture.knockout && state.minute === 90 && state.homeState.goals === state.awayState.goals) {
    const extra = simulateExtraTime(state);
    state = extra.nextState;
    history = [...history, ...extra.events];
  }
  if (state.minute >= 90) {
    const { result, players } = completeFixture(finishMatch(state, history), state.home, state.away, home, away, fixture.friendly);
    const saved = checkpoint.trainingAbsences ? { ...result, trainingAbsences: checkpoint.trainingAbsences } : result;
    return { finished: await store.saveMatch(fixture.id, saved, players) };
  }

  const first = state.minute === 0;
  const homeChange = first ? {} : segmentChange(home.isBot, state.homeState.goals < state.awayState.goals, state.home, fixture.homeChange);
  const awayChange = first ? {} : segmentChange(away.isBot, state.awayState.goals < state.homeState.goals, state.away, fixture.awayChange);
  const half = first ? 1 : 2;
  const segment = fixture.twoHalves ? half : state.minute / 15 + 1;
  let { events, nextState } = fixture.twoHalves
    ? simulateHalf(state, homeChange, awayChange, (formation, playerIds) => {
      const active = new Set(playerIds);
      return arrangeSlots([...home.players, ...away.players].filter(({ id }) => active.has(id)), formation)
        .map((player) => player?.id);
    })
    : simulateSegment(state, homeChange, awayChange, segment);
  // Uzatma ve penaltılar mevcut ikinci yayın parçasının zaman çizelgesinde açılır.
  if (fixture.twoHalves && half === 2 && fixture.knockout &&
      nextState.homeState.goals === nextState.awayState.goals) {
    const extra = simulateExtraTime(nextState);
    nextState = extra.nextState;
    events = [...events, ...extra.events];
  }
  const next = { ...checkpoint, state: nextState, events: [...history, ...events] };
  if (!fixture.twoHalves) {
    await store.saveSegment(fixture.id, segment, next, events);
  } else {
    const result = { ...finishMatch(nextState, next.events), lineups: initialLineups(state.home, state.away) };
    await store.saveSegment(fixture.id, segment, next, events, prepareBroadcast(fixture.id, next, result, half));
  }
  return { finished: false };
}

export async function startSecondHalf(store: MatchdayStore, id: string, now: Date) {
  const fixture = await store.nextDue(now.toISOString(), id);
  if (fixture?.twoHalves && fixture.previous && fixture.previous.state.minute >= 45) {
    await advanceFixture(store, fixture);
  }
  return { started: await store.secondHalfStarted?.(id) ?? false };
}

export async function runMatchday(store: MatchdayStore, now: Date): Promise<number> {
  const cutoff = now.toISOString();
  let played = 0;
  await store.train?.(cutoff);
  for (;;) {
    const fixture = await store.nextDue(cutoff);
    if (!fixture || fixture.result !== null || Date.parse(fixture.kickoffAt) > now.getTime()) return played;
    if ((await advanceFixture(store, fixture)).finished) {
      played++;
      await store.train?.(cutoff);
    }
  }
}
