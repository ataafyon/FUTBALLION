import type { MatchPlayer, Team } from "@futballion/shared";
import { INCIDENT_EFFECTS, prepareIncidentRisk } from "./incidents";
import { attackAccess, pitchStrength, playOpenAttack, preparePitchPlayer, slotPlayer, slotPlayers } from "./pitch";
import { createRng } from "./rng";
import { classifySetPiece, resolveSetPiece, type SimulationEvent, type SimulationResult } from "./set-pieces";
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

export function simulateMatchWithTactics(home: MatchSide, away: MatchSide, seed: number): SimulationResult {
  const rng = createRng(seed);
  // Olay çekilişleri atakların rastgele sayı dizisini değiştirmez.
  const incidentRng = createRng(seed ^ 0x9e3779b9);
  const setPieceRng = createRng(seed ^ 0x85ebca6b);
  const pitchRng = createRng(seed ^ 0xc2b2ae35);
  const homeTactics = resolveTactics(home);
  const awayTactics = resolveTactics(away);
  const tempo = homeTactics.tempo * awayTactics.tempo;
  const events: SimulationEvent[] = [];

  function prepareAttack(
    { team, formation = "4-4-2" }: MatchSide,
    homeBonus: number,
    own: typeof homeTactics,
    opponent: typeof homeTactics,
  ) {
    const attacksPerMinute = (ATTACKS_PER_TEAM / 90) * tempo * own.style.attacks *
      own.passing.attacks * opponent.defensiveLine.opponentAttacks;
    function preparePlayer(player: ReturnType<typeof slotPlayers>[number]) {
      const riskAtShare = prepareIncidentRisk(player, own.pressingLevel);
      return { ...player, pitchPlayer: preparePitchPlayer(player, own.instructions), riskAtShare, risk: riskAtShare(1) };
    }
    const lineup = slotPlayers(team.lineup, formation).map(preparePlayer);
    const entered = new Map(lineup.map(({ id }) => [id, 0]));
    const bench = new Map(team.substitutes?.slice(0, 7)
      .filter(({ id }) => !team.lineup.some((player) => player.id === id)).map((player) => [player.id, player]));
    return {
      id: team.id,
      lineup,
      entered,
      minutes: Object.create(null) as Record<string, number>,
      bench,
      plan: team.substitutionPlan?.slice(0, 5) ?? [],
      preparePlayer,
      changes: 0,
      windows: new Set<number>(),
      pitch: pitchStrength(lineup.map(({ pitchPlayer }) => pitchPlayer)),
      booked: new Set<string>(),
      startingSize: lineup.length,
      lineupShare: 1,
      goals: 0,
      homeBonus,
      instructions: own.instructions,
      earlyAttacks: attacksPerMinute * own.pressing.early,
      lateAttacks: attacksPerMinute * own.pressing.late,
    };
  }

  const homeAttack = prepareAttack(home, HOME_ADVANTAGE, homeTactics, awayTactics);
  const awayAttack = prepareAttack(away, 0, awayTactics, homeTactics);
  function refresh(side: typeof homeAttack) {
    side.pitch = pitchStrength(side.lineup.map(({ pitchPlayer }) => pitchPlayer));
    side.lineupShare = side.lineup.length / side.startingSize;
    for (const player of side.lineup) player.risk = player.riskAtShare(side.lineupShare);
  }

  function recordExit(side: typeof homeAttack, id: string, minute: number) {
    side.minutes[id] = minute - (side.entered.get(id) ?? 0);
  }

  function substitute(side: typeof homeAttack, index: number, minute: number, incomingId?: string, halftime = false) {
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

    const elapsed = halftime ? 45 : minute;
    recordExit(side, outgoing.id, elapsed);
    side.entered.set(incoming.id, elapsed);
    side.bench.delete(incoming.id);
    side.lineup[index] = side.preparePlayer(incoming);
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
      if (!player || (rule.condition === "fitness" && (player.condition ?? 100) >= rule.threshold) ||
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
    if (!player || !(roll < player.risk.yellow)) return;

    const { id: playerId, risk } = player;
    if (roll < risk.injury) {
      const matchesOut = 1 + Math.floor(severityRoll * INCIDENT_EFFECTS.maxInjuryMatchesOut);
      events.push({ type: "injury", playerId, matchesOut, minute, teamId });
      if (substitute(side, index, minute)) return;
    } else {
      if (roll >= risk.red) {
        const booked = side.booked.has(playerId);
        if (booked && roll >= risk.bookedYellow) return;
        events.push({ type: "yellow", playerId, minute, teamId });
        if (!booked) {
          side.booked.add(playerId);
          return;
        }
      }
      events.push({ type: "red", playerId, matchesOut: INCIDENT_EFFECTS.redMatchesOut, minute, teamId });
    }

    // Kalan oyuncuların sırası olay ve gol çekilişleri için önemlidir.
    recordExit(side, playerId, minute);
    lineup.splice(index, 1);
    refresh(side);
  }

  function playAttack(side: typeof homeAttack, opponent: typeof homeAttack, minute: number, early: boolean) {
    // Her dakika iki takım için aynı sayıda çekiliş yapılır.
    const attackRoll = rng();
    const goalRoll = rng();
    const scorerRoll = rng();
    const setPiece = classifySetPiece(setPieceRng(), setPieceRng());
    const attacksPerMinute = early ? side.earlyAttacks : side.lateAttacks;
    const access = attackAccess(side.pitch, opponent.pitch);
    if (attackRoll >= attacksPerMinute * side.lineupShare * access) return;

    if (setPiece) {
      const result = resolveSetPiece(setPiece, side.lineup, opponent.lineup, setPieceRng(), setPieceRng());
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

    const result = playOpenAttack(side.pitch, opponent.pitch, side.instructions, early,
      side.homeBonus + (opponent.instructions.style === "attacking" ? 0.012 :
        opponent.instructions.style === "defensive" ? -0.012 : 0), pitchRng, goalRoll, scorerRoll);
    if (!result) return;
    const { zone, scorerId } = result;
    if (scorerId !== undefined) {
      events.push({ minute, type: "goal", teamId: side.id, zone, playerId: scorerId });
      side.goals++;
    } else {
      events.push({ minute, type: "chance", teamId: side.id, zone });
    }
  }

  for (let minute = 1; minute <= 90; minute++) {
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

  for (const side of [homeAttack, awayAttack]) {
    for (const { id } of side.lineup) recordExit(side, id, 90);
  }
  const bench = [...(home.team.substitutes ?? []), ...(away.team.substitutes ?? [])];

  return {
    playerMinutes: { ...homeAttack.minutes, ...awayAttack.minutes },
    substitutes: Object.fromEntries(bench.map(({ id, name, number }) => [id, { name, number }])),
    homeTeamId: home.team.id,
    awayTeamId: away.team.id,
    homeGoals: homeAttack.goals,
    awayGoals: awayAttack.goals,
    events,
  };
}
