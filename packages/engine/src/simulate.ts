import type { MatchPlayer, Team } from "@futballion/shared";
import { INCIDENT_EFFECTS, prepareIncidentRisk } from "./incidents";
import { createRng } from "./rng";
import { classifySetPiece, resolveSetPiece, type SimulationEvent, type SimulationResult } from "./set-pieces";
import { resolveTactics, TACTIC_EFFECTS, type MatchSide, type SimulationTeam } from "./tactics";

/** Ev sahibi avantajı (güce eklenen puan). */
const HOME_ADVANTAGE = 3;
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

const SCORER_WEIGHTS: Record<MatchPlayer["position"], number> = { FW: 6, MF: 3, DF: 1, GK: 0 };

function pickScorer(lineup: { id: string; weight: number }[], totalWeight: number, scorerRoll: number): string | undefined {
  let roll = scorerRoll * totalWeight;
  for (const player of lineup) {
    roll -= player.weight;
    if (roll <= 0 && player.weight > 0) return player.id;
  }
  return lineup[0]?.id;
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
  const h = teamStrength(home.team);
  const a = teamStrength(away.team);
  const homeTactics = resolveTactics(home);
  const awayTactics = resolveTactics(away);
  const tempo = homeTactics.tempo * awayTactics.tempo;
  const events: SimulationEvent[] = [];

  function prepareAttack(
    team: SimulationTeam,
    attack: number,
    opponentDefense: number,
    own: typeof homeTactics,
    opponent: typeof homeTactics,
  ) {
    const attacksPerMinute = (ATTACKS_PER_TEAM / 90) * tempo * own.style.attacks *
      own.passing.attacks * opponent.defensiveLine.opponentAttacks;
    let totalWeight = 0;
    const lineup = team.lineup.map((player) => {
      const weight = SCORER_WEIGHTS[player.position];
      totalWeight += weight;
      const riskAtShare = prepareIncidentRisk(player, own.pressingLevel);
      return { ...player, weight, riskAtShare, risk: riskAtShare(1) };
    });
    return {
      id: team.id,
      lineup,
      totalWeight,
      booked: new Set<string>(),
      startingSize: team.lineup.length,
      lineupShare: 1,
      goals: 0,
      attack,
      opponentDefense,
      qualityMultiplier: own.passing.quality * opponent.style.concededQuality *
        opponent.defensiveLine.concededQuality,
      earlyAttacks: attacksPerMinute * own.pressing.early,
      lateAttacks: attacksPerMinute * own.pressing.late,
    };
  }

  const homeAttack = prepareAttack(
    home.team,
    h.attack * homeTactics.attackStrength + HOME_ADVANTAGE,
    a.defense * awayTactics.defenseStrength,
    homeTactics,
    awayTactics,
  );
  const awayAttack = prepareAttack(
    away.team,
    a.attack * awayTactics.attackStrength,
    h.defense * homeTactics.defenseStrength + HOME_ADVANTAGE / 2,
    awayTactics,
    homeTactics,
  );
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
    lineup.copyWithin(index, index + 1);
    lineup.pop();
    side.totalWeight -= player.weight;
    side.lineupShare = lineup.length / side.startingSize;
    for (const remaining of lineup) remaining.risk = remaining.riskAtShare(side.lineupShare);
  }

  function playAttack(side: typeof homeAttack, opponent: typeof homeAttack, minute: number, early: boolean) {
    // Her dakika iki takım için aynı sayıda çekiliş yapılır.
    const attackRoll = rng();
    const goalRoll = rng();
    const scorerRoll = rng();
    const setPiece = classifySetPiece(setPieceRng(), setPieceRng());
    const attacksPerMinute = early ? side.earlyAttacks : side.lateAttacks;
    if (attackRoll >= attacksPerMinute * side.lineupShare) return;

    if (setPiece) {
      const result = resolveSetPiece(setPiece, side.lineup, opponent.lineup, setPieceRng(), setPieceRng());
      if (!result) return;
      const { takerId, scorerId } = result;
      events.push({ minute, type: setPiece, teamId: side.id, playerId: takerId });
      if (scorerId !== undefined) {
        events.push({ minute, type: "goal", teamId: side.id, playerId: scorerId, setPiece });
        side.goals++;
      } else if (setPiece === "penalty") {
        events.push({ minute, type: "penalty_missed", teamId: side.id, playerId: takerId });
      } else {
        events.push({ minute, type: "chance", teamId: side.id, setPiece });
      }
      return;
    }

    const strengthDifference = side.attack * side.lineupShare - side.opponentDefense * opponent.lineupShare;
    const baseQuality = Math.min(0.25, Math.max(0.05, 0.11 + strengthDifference * 0.006));
    if (goalRoll < baseQuality * side.qualityMultiplier) {
      const playerId = pickScorer(side.lineup, side.totalWeight, scorerRoll);
      events.push({ minute, type: "goal", teamId: side.id, playerId });
      side.goals++;
    } else {
      events.push({ minute, type: "chance", teamId: side.id });
    }
  }

  for (let minute = 1; minute <= 90; minute++) {
    playIncident(homeAttack, minute);
    playIncident(awayAttack, minute);

    const early = minute <= TACTIC_EFFECTS.pressingSwitchMinute;
    playAttack(homeAttack, awayAttack, minute, early);
    playAttack(awayAttack, homeAttack, minute, early);
  }

  return {
    homeTeamId: home.team.id,
    awayTeamId: away.team.id,
    homeGoals: homeAttack.goals,
    awayGoals: awayAttack.goals,
    events,
  };
}
