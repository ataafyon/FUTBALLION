import { FORMATION_SLOTS, defaultRoleForPosition, type Formation, clampEnergy, energyPerformance, matchEnergyCost, type MatchPlayer, type PenaltyShootout, type Team, type TeamInstructions } from "@futballion/shared";
import { isCriticalMoment } from "./critical-moment";
import { INCIDENT_EFFECTS, prepareIncidentRisk } from "./incidents";
import { attackAccess, pitchStrength, playOpenAttack, preparePitchPlayer, slotPlayer, slotPlayers } from "./pitch";
import { resumeRng } from "./rng";
import { classifySetPiece, penaltyConversion, penaltyOrder, resolveSetPiece, type SimulationEvent, type SimulationResult } from "./set-pieces";
import { resolveTactics, TACTIC_EFFECTS, type MatchSide, type SimulationTeam } from "./tactics";

const HOME_ADVANTAGE = 0.008;
/** Maç başına ortalama atak sayısı (her takım için). */
const ATTACKS_PER_TEAM = 12;

function average(players: MatchPlayer[], filter: (p: MatchPlayer) => boolean): number {
  const list = players.filter(filter);
  if (list.length === 0) return 30;
  return list.reduce((sum, p) => sum + p.rating, 0) / list.length;
}

export interface TeamStrength {
  attack: number;
  defense: number;
}

/** Kadrodan hücum ve savunma gücü hesaplar (1–100 ölçeği). */
export function teamStrength(team: Team): TeamStrength {
  const fw = average(team.lineup, (p) => p.position === "FW");
  const mf = average(team.lineup, (p) => p.position === "MF");
  const df = average(team.lineup, (p) => p.position === "DF");
  const gk = average(team.lineup, (p) => p.position === "GK");
  return {
    attack: fw * 0.6 + mf * 0.4,
    defense: df * 0.5 + gk * 0.3 + mf * 0.2,
  };
}

/**
 * Bir maçı simüle eder. Saf fonksiyon: aynı girdi + aynı seed = aynı sonuç.
 */
export function simulateMatch(home: SimulationTeam, away: SimulationTeam, seed: number): SimulationResult {
  return simulateMatchWithTactics({ team: home }, { team: away }, seed);
}

export function simulateMatchWithTactics(home: MatchSide, away: MatchSide, seed: number, derby = false): SimulationResult {
  const { events, nextState } = simulateSpan(createMatchState(home, away, seed, derby), {}, {}, 90);
  return finishMatch(nextState, events);
}

type SlottedPlayer = ReturnType<typeof slotPlayers>[number];
type SideState = {
  lineup: SlottedPlayer[];
  entered: [string, number][];
  minutes: Record<string, number>;
  bench: NonNullable<SimulationTeam["substitutes"]>;
  changes: number;
  windows: number[];
  booked: string[];
  injuries: [string, number][];
  startingSize: number;
  goals: number;
};

export interface MatchState {
  minute: number;
  home: MatchSide;
  away: MatchSide;
  homeState: SideState;
  awayState: SideState;
  random: { cursor: number }[];
  derby?: boolean;
  /** Tarafsız saha: iki takıma da ev sahibi avantajı verilmez (kupa maçları). */
  neutral?: boolean;
}

type SlotSelection = (formation: Formation, playerIds: readonly string[]) => readonly (string | undefined)[];

export interface SegmentIntervention {
  formation?: Formation;
  instructions?: TeamInstructions;
  substitutions?: { outgoingId: string; incomingId: string }[];
}

export function createMatchState(home: MatchSide, away: MatchSide, seed: number, derby = false, neutral = false): MatchState {
  function start({ team, formation = "4-4-2" }: MatchSide): SideState {
    const lineup = slotPlayers(team.lineup, formation);
    return {
      lineup, entered: lineup.map(({ id }) => [id, 0]), minutes: {},
      bench: (team.substitutes ?? []).slice(0, 7)
        .filter(({ id }) => !team.lineup.some((player) => player?.id === id)),
      changes: 0, windows: [], booked: [], injuries: [], startingSize: lineup.length, goals: 0,
    };
  }
  // Her çekiliş akışı sonraki parçaya kendi konumundan devam eder.
  return {
    minute: 0, home, away, derby, ...(neutral ? { neutral } : {}), homeState: start(home), awayState: start(away),
    random: [seed, seed ^ 0x9e3779b9, seed ^ 0x85ebca6b, seed ^ 0xc2b2ae35]
      .map((value) => ({ cursor: value >>> 0 })),
  };
}

export function simulateSegment(
  state: MatchState, tacticsHome: SegmentIntervention, tacticsAway: SegmentIntervention, segment: number,
) {
  if (!Number.isInteger(segment) || segment < 1 || segment > 6 || state.minute !== (segment - 1) * 15) {
    throw new RangeError("Maç parçası sıra dışında.");
  }
  return simulateSpan(state, tacticsHome, tacticsAway, segment * 15);
}

export function simulateHalf(
  state: MatchState, home: SegmentIntervention = {}, away: SegmentIntervention = {}, selectSlots?: SlotSelection,
) {
  if (state.minute !== 0 && state.minute !== 45) throw new RangeError("Maç yarısı sıra dışında.");
  return simulateSpan(state, home, away, state.minute + 45, selectSlots);
}

function simulateSpan(
  state: MatchState, changeHome: SegmentIntervention, changeAway: SegmentIntervention, end: number, selectSlots?: SlotSelection,
) {
  const home = { ...state.home, instructions: changeHome.instructions ?? state.home.instructions };
  const away = { ...state.away, instructions: changeAway.instructions ?? state.away.instructions };
  const random = state.random.map(({ cursor }) => ({ cursor }));
  const rng = resumeRng(random[0]!);
  const incidentRng = resumeRng(random[1]!);
  const setPieceRng = resumeRng(random[2]!);
  const pitchRng = resumeRng(random[3]!);
  const homeTactics = resolveTactics(home);
  const awayTactics = resolveTactics(away);
  const tempo = homeTactics.tempo * awayTactics.tempo;
  const events: SimulationEvent[] = [];

  function prepareAttack(
    { team }: MatchSide,
    previous: SideState,
    homeBonus: number,
    own: typeof homeTactics,
    opponent: typeof homeTactics,
  ) {
    const attacksPerMinute = (ATTACKS_PER_TEAM / 90) * tempo * own.style.attacks *
      own.passing.attacks * opponent.defensiveLine.opponentAttacks;
    const lineupShare = previous.startingSize === 0 ? 1 : previous.lineup.length / previous.startingSize;
    const lineup = [...previous.lineup];
    const pitching = new Map(lineup.map((player) => [player.id, preparePitchPlayer({ ...player, condition: 100 }, own.instructions)]));
    return {
      id: team.id,
      lineup,
      entered: new Map(previous.entered),
      minutes: Object.assign(Object.create(null) as Record<string, number>, previous.minutes),
      bench: new Map(previous.bench.map((player) => [player.id, player])),
      plan: team.substitutionPlan?.slice(0, 5) ?? [],
      changes: previous.changes,
      windows: new Set(previous.windows),
      pitching,
      shape: pitchStrength([...pitching.values()]),
      pressing: own.pressingLevel,
      booked: new Set(previous.booked),
      injuries: new Map(previous.injuries),
      startingSize: previous.startingSize,
      lineupShare,
      goals: previous.goals,
      homeBonus,
      instructions: own.instructions,
      earlyAttacks: attacksPerMinute * own.pressing.early,
      lateAttacks: attacksPerMinute * own.pressing.late,
    };
  }

  const homeAttack = prepareAttack(home, state.homeState, state.neutral ? 0 : HOME_ADVANTAGE, homeTactics, awayTactics);
  const awayAttack = prepareAttack(away, state.awayState, 0, awayTactics, homeTactics);
  function refresh(side: typeof homeAttack) {
    side.lineupShare = side.startingSize === 0 ? 1 : side.lineup.length / side.startingSize;
    side.shape = pitchStrength(side.lineup.map(({ id }) => side.pitching.get(id)!));
  }

  function currentEnergy(side: typeof homeAttack, player: SlottedPlayer, minute: number): number {
    const played = minute - (side.entered.get(player.id) ?? 0);
    return clampEnergy((player.condition ?? 100) - matchEnergyCost(played, player.age ?? 26));
  }

  function recordExit(side: typeof homeAttack, id: string, minute: number) {
    side.minutes[id] = minute - (side.entered.get(id) ?? 0);
  }

  function substitute(side: typeof homeAttack, index: number, minute: number, incomingId?: string,
    halftime = false, elapsed = halftime ? 45 : minute) {
    const outgoing = side.lineup[index];
    if (!outgoing || side.changes >= 5 ||
      (!halftime && side.windows.size >= 3 && !side.windows.has(minute))) return false;
    const slot = { role: outgoing.slotRole, zone: outgoing.zone };
    const candidates = incomingId === undefined ? [...side.bench.values()] : [side.bench.get(incomingId)];
    const incoming = candidates.reduce<ReturnType<typeof slotPlayer>>((best, player) => {
      const slotted = player && slotPlayer(player, slot);
      return slotted && (!best || slotted.fit > best.fit) ? slotted : best;
    }, undefined);
    if (!incoming) return false;

    recordExit(side, outgoing.id, elapsed);
    side.entered.set(incoming.id, elapsed);
    side.bench.delete(incoming.id);
    side.lineup[index] = incoming;
    side.pitching.set(incoming.id, preparePitchPlayer({ ...incoming, condition: 100 }, side.instructions));
    side.changes++;
    if (!halftime) side.windows.add(minute);
    refresh(side);
    events.push({ type: "substitution", minute, teamId: side.id, playerId: outgoing.id, replacementId: incoming.id });
    return true;
  }

  function playPlan(side: typeof homeAttack, opponent: typeof awayAttack, minute: number) {
    for (const rule of side.plan) {
      if (minute < rule.minute || (rule.condition === "minute" && minute !== rule.minute)) continue;
      const index = side.lineup.findIndex(({ id }) => id === rule.outgoingId);
      const player = side.lineup[index];
      if (!player || (rule.condition === "fitness" && currentEnergy(side, player, minute === 46 ? 45 : minute) >= rule.threshold) ||
        (rule.condition === "leading" && side.goals <= opponent.goals)) continue;
      substitute(side, index, minute, rule.incomingId, minute === 46);
    }
  }

  function playIncident(side: typeof homeAttack, minute: number) {
    const { lineup, id: teamId } = side;
    const index = Math.floor(incidentRng() * lineup.length);
    const roll = incidentRng();
    const severityRoll = incidentRng();
    const player = lineup[index];
    if (!player) return;
    const risk = prepareIncidentRisk(player, side.pressing, currentEnergy(side, player, minute))(side.lineupShare);
    if (roll >= risk.yellow) return;
    const playerId = player.id;
    if (roll < risk.injury) {
      const matchesOut = 1 + Math.floor(severityRoll * INCIDENT_EFFECTS.maxInjuryMatchesOut);
      side.injuries.set(playerId, matchesOut);
      events.push({ type: "injury", playerId, matchesOut, minute, teamId });
      if (substitute(side, index, minute)) return;
    } else {
      const secondYellow = roll >= risk.red;
      if (secondYellow) {
        const booked = side.booked.has(playerId);
        if (booked && roll >= risk.bookedYellow) return;
        events.push({ type: "yellow", playerId, minute, teamId });
        if (!booked) {
          side.booked.add(playerId);
          return;
        }
      }
      // Direkt kırmızı daha uzun ceza getirir; ikinci sarıdan gelen kırmızı tek maçtır.
      const matchesOut = secondYellow ? INCIDENT_EFFECTS.secondYellowMatchesOut : INCIDENT_EFFECTS.redMatchesOut;
      events.push({ type: "red", playerId, matchesOut, minute, teamId });
    }

    // Kalan oyuncuların sırası olay ve gol çekilişleri için önemlidir.
    recordExit(side, playerId, minute);
    lineup.splice(index, 1);
    refresh(side);
  }

  function currentPitch(side: typeof homeAttack, minute: number, trailing: boolean) {
    const power = trailing ? 1 + Math.min(3, side.lineup.filter(({ age }) => (age ?? 26) >= 30).length) * 0.01 : 1;
    const scales = new Map(side.lineup.map((player) => [player.id, energyPerformance(currentEnergy(side, player, minute))]));
    return pitchStrength(side.lineup.map(({ id }) => side.pitching.get(id)!), power, (id) => scales.get(id)!);
  }

  function playAttack(side: typeof homeAttack, opponent: typeof homeAttack, minute: number, early: boolean) {
    // Her dakika iki takım için aynı sayıda çekiliş yapılır.
    const attackRoll = rng();
    const goalRoll = rng();
    const scorerRoll = rng();
    const setPiece = classifySetPiece(setPieceRng(), setPieceRng());
    const attacksPerMinute = early ? side.earlyAttacks : side.lateAttacks;
    const access = attackAccess(side.shape, opponent.shape);
    if (attackRoll >= attacksPerMinute * side.lineupShare * access) return;

    if (setPiece) {
      const lineup = side.lineup.map((player) => ({ ...player, condition: currentEnergy(side, player, minute) }));
      const defending = opponent.lineup.map((player) => ({ ...player, condition: currentEnergy(opponent, player, minute) }));
      const result = resolveSetPiece(setPiece, lineup, defending, setPieceRng(), setPieceRng(),
        isCriticalMoment(minute, state.derby ?? false, setPiece));
      if (!result) return;
      const { takerId, scorerId } = result;
      const zone = setPiece === "corner" ? { band: 5, lane: scorerRoll < 0.5 ? 0 : 4 } as const
        : { band: setPiece === "penalty" ? 5 : 4, lane: 2 } as const;
      events.push({ minute, type: setPiece, teamId: side.id, zone, playerId: takerId });
      if (scorerId !== undefined) {
        events.push({ minute, type: "goal", teamId: side.id, zone: { band: 5, lane: 2 }, playerId: scorerId, setPiece });
        side.goals++;
      } else if (setPiece === "penalty") {
        events.push({ minute, type: "penalty_missed", teamId: side.id, zone, playerId: takerId });
      } else {
        events.push({ minute, type: "chance", teamId: side.id, zone, setPiece });
      }
      return;
    }

    const ownPitch = currentPitch(side, minute, side.goals < opponent.goals);
    const rivalPitch = currentPitch(opponent, minute, opponent.goals < side.goals);
    const result = playOpenAttack(ownPitch, rivalPitch, side.instructions, early,
      side.homeBonus + (opponent.instructions.style === "attacking" ? 0.012 :
        opponent.instructions.style === "defensive" ? -0.012 : 0), pitchRng, goalRoll, scorerRoll, minute, state.derby,
      { own: side.shape, rival: opponent.shape });
    if (!result) return;
    const { zone, scorerId } = result;
    if (scorerId !== undefined) {
      events.push({ minute, type: "goal", teamId: side.id, zone, playerId: scorerId });
      side.goals++;
    } else {
      events.push({ minute, type: "chance", teamId: side.id, zone });
    }
  }

  function intervene(side: typeof homeAttack, kickoff: MatchSide, change: SegmentIntervention) {
    for (const { outgoingId, incomingId } of change.substitutions ?? []) {
      const index = side.lineup.findIndex(({ id }) => id === outgoingId);
      substitute(side, index, state.minute + 1, incomingId, state.minute === 45, state.minute);
    }
    const { formation } = change;
    if (state.minute !== 45 || !formation || formation === (kickoff.formation ?? "4-4-2")) return;
    if (!selectSlots) throw new Error("Diziliş için oyuncu yerleştirme işlevi gerekli.");

    const active = new Map(side.lineup.map((player) => [player.id, player]));
    const original = new Map([...kickoff.team.lineup, ...(kickoff.team.substitutes ?? [])]
      .flatMap((player) => player ? [[player.id, player] as const] : []));
    const slots = selectSlots(formation, [...active.keys()]);
    side.lineup = FORMATION_SLOTS[formation].flatMap((slot, index) => {
      const id = slots[index];
      const player = id === undefined ? undefined : active.get(id);
      if (!player) return [];
      const source = original.get(player.id);
      const role = player.role ?? defaultRoleForPosition(source?.position ?? player.position);
      const placed = slotPlayer({ ...player, role }, slot);
      return placed ? [placed] : [];
    });
    side.pitching.clear();
    for (const player of side.lineup) {
      side.pitching.set(player.id, preparePitchPlayer({ ...player, condition: 100 }, side.instructions));
    }
    refresh(side);
  }
  intervene(homeAttack, state.home, changeHome);
  intervene(awayAttack, state.away, changeAway);

  for (let minute = state.minute + 1; minute <= end; minute++) {
    if (minute === 46) {
      playPlan(homeAttack, awayAttack, minute);
      playPlan(awayAttack, homeAttack, minute);
    }
    playIncident(homeAttack, minute);
    playIncident(awayAttack, minute);
    if (minute !== 46) {
      playPlan(homeAttack, awayAttack, minute);
      playPlan(awayAttack, homeAttack, minute);
    }
    const early = minute <= TACTIC_EFFECTS.pressingSwitchMinute;
    playAttack(homeAttack, awayAttack, minute, early);
    playAttack(awayAttack, homeAttack, minute, early);
  }

  function snapshot(side: typeof homeAttack): SideState {
    if (end >= 90) {
      for (const { id } of side.lineup) recordExit(side, id, end);
    }
    return {
      lineup: side.lineup,
      entered: [...side.entered], minutes: { ...side.minutes }, bench: [...side.bench.values()],
      changes: side.changes, windows: [...side.windows], booked: [...side.booked],
      injuries: [...side.injuries], startingSize: side.startingSize, goals: side.goals,
    };
  }

  return {
    events,
    nextState: {
      derby: state.derby, ...(state.neutral ? { neutral: true } : {}), minute: end, home, away, random,
      homeState: snapshot(homeAttack), awayState: snapshot(awayAttack),
    },
  };
}

/** Eleme maçında 90 dakika berabere biterse 91–120. dakikalar oynanır. */
export function simulateExtraTime(state: MatchState, home: SegmentIntervention = {}, away: SegmentIntervention = {}) {
  if (state.minute !== 90 || state.homeState.goals !== state.awayState.goals) {
    throw new RangeError("Uzatma yalnızca 90 dakika berabere bitince oynanır.");
  }
  return simulateSpan(state, home, away, 120);
}

/** Uzatma da berabere bittiyse penaltı atışları: 5'er atış, eşitlikte tek tek devam. */
export function penaltyShootout(state: MatchState): PenaltyShootout {
  if (state.minute !== 120 || state.homeState.goals !== state.awayState.goals) {
    throw new RangeError("Penaltı atışları yalnızca uzatma berabere bitince yapılır.");
  }
  const random = resumeRng({ cursor: state.random[2]!.cursor });
  function onPitch(side: SideState) {
    return side.lineup.map((player) => ({
      ...player,
      condition: clampEnergy((player.condition ?? 100) - matchEnergyCost(
        120 - (new Map(side.entered).get(player.id) ?? 0), player.age ?? 26)),
    }));
  }
  const sides = [
    { id: state.home.team.id, lineup: onPitch(state.homeState) },
    { id: state.away.team.id, lineup: onPitch(state.awayState) },
  ].map((side) => ({ ...side, order: penaltyOrder(side.lineup), keeper: side.lineup.find(({ position }) => position === "GK") }));
  const score = [0, 0];
  const kicks: PenaltyShootout["kicks"] = [];
  for (let round = 0; ; round++) {
    for (const index of [0, 1]) {
      const side = sides[index]!;
      const taker = side.order[round % side.order.length]!;
      const scored = random() < penaltyConversion(taker, sides[1 - index]!.keeper);
      if (scored) score[index]!++;
      kicks.push({ teamId: side.id, playerId: taker.id, scored });
      // İlk 5 atışta fark kapatılamayacak hale gelince seri biter.
      if (round < 5) {
        const left = (side: number) => 5 - round - (side <= index ? 1 : 0);
        if (score[0]! > score[1]! + left(1) || score[1]! > score[0]! + left(0)) return { home: score[0]!, away: score[1]!, kicks };
      }
    }
    if (round >= 4 && score[0] !== score[1]) return { home: score[0]!, away: score[1]!, kicks };
    if (round > 60) throw new Error("Penaltı atışları bitmedi.");
  }
}

/**
 * Tarafsız sahada eleme maçı: 90 dakika, berabere biterse 30 dakika uzatma, yine berabereyse penaltı atışları.
 */
export function simulateKnockoutMatch(home: MatchSide, away: MatchSide, seed: number): SimulationResult {
  const regular = simulateSpan(createMatchState(home, away, seed, false, true), {}, {}, 90);
  let state = regular.nextState;
  const events = [...regular.events];
  if (state.homeState.goals === state.awayState.goals) {
    const extra = simulateExtraTime(state);
    state = extra.nextState;
    events.push(...extra.events);
  }
  return finishMatch(state, events);
}

/** Kazanan takım; normal süre veya uzatma ya da penaltı atışları sonrası. Lig maçında beraberlikte null. */
export function matchWinner(result: Pick<SimulationResult, "homeTeamId" | "awayTeamId" | "homeGoals" | "awayGoals" | "shootout">) {
  const home = result.homeGoals + (result.shootout?.home ?? 0);
  const away = result.awayGoals + (result.shootout?.away ?? 0);
  return home > away ? result.homeTeamId : away > home ? result.awayTeamId : null;
}

export function finishMatch(state: MatchState, events: SimulationEvent[]): SimulationResult {
  const { home, away, homeState, awayState } = state;
  const bench = [...(home.team.substitutes ?? []), ...(away.team.substitutes ?? [])];
  const playerMinutes = { ...homeState.minutes, ...awayState.minutes };
  const playerEnergy = Object.fromEntries([...home.team.lineup, ...away.team.lineup, ...bench]
    .flatMap((player) => player && Object.hasOwn(playerMinutes, player.id) ? [[player.id,
      clampEnergy((player.condition ?? 100) - matchEnergyCost(playerMinutes[player.id]!, player.age ?? 26))]] : []));

  return {
    playerMinutes,
    playerEnergy,
    substitutes: Object.fromEntries(bench.map(({ id, name, number }) => [id, { name, number }])),
    homeTeamId: home.team.id,
    awayTeamId: away.team.id,
    homeGoals: homeState.goals,
    awayGoals: awayState.goals,
    events,
    ...(state.minute === 120 ? { extraTime: true } : {}),
    ...(state.minute === 120 && homeState.goals === awayState.goals ? { shootout: penaltyShootout(state) } : {}),
  };
}
