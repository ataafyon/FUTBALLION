import type { MatchEvent, MatchPlayer, MatchResult, Team } from "@futballion/shared";
import { rollIncident } from "./incidents";
import { createRng } from "./rng";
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

function pickScorer(team: Team, scorerRoll: number): MatchPlayer | undefined {
  const weights: Record<MatchPlayer["position"], number> = { FW: 6, MF: 3, DF: 1, GK: 0 };
  const total = team.lineup.reduce((s, p) => s + weights[p.position], 0);
  let roll = scorerRoll * total;
  for (const p of team.lineup) {
    roll -= weights[p.position];
    if (roll <= 0 && weights[p.position] > 0) return p;
  }
  return team.lineup[0];
}

/**
 * Bir maçı simüle eder. Saf fonksiyon: aynı girdi + aynı seed = aynı sonuç.
 */
export function simulateMatch(home: SimulationTeam, away: SimulationTeam, seed: number): MatchResult {
  return simulateMatchWithTactics({ team: home }, { team: away }, seed);
}

export function simulateMatchWithTactics(home: MatchSide, away: MatchSide, seed: number): MatchResult {
  const rng = createRng(seed);
  // Olay çekilişleri atakların rastgele sayı dizisini değiştirmez.
  const incidentRng = createRng(seed ^ 0x9e3779b9);
  const h = teamStrength(home.team);
  const a = teamStrength(away.team);
  const homeTactics = resolveTactics(home);
  const awayTactics = resolveTactics(away);
  const tempo = homeTactics.tempo * awayTactics.tempo;
  const events: MatchEvent[] = [];

  function prepareAttack(
    team: SimulationTeam,
    attack: number,
    opponentDefense: number,
    own: typeof homeTactics,
    opponent: typeof homeTactics,
  ) {
    return {
      team: { ...team, lineup: [...team.lineup] },
      booked: new Set<string>(),
      startingSize: team.lineup.length,
      lineupShare: 1,
      goals: 0,
      attack,
      opponentDefense,
      qualityMultiplier: own.passing.quality * opponent.style.concededQuality *
        opponent.defensiveLine.concededQuality,
      attacksPerMinute: (ATTACKS_PER_TEAM / 90) * tempo * own.style.attacks *
        own.passing.attacks * opponent.defensiveLine.opponentAttacks,
      pressing: own.pressing,
      pressingLevel: own.pressingLevel,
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
  const sides = [[homeAttack, awayAttack], [awayAttack, homeAttack]] as const;

  for (let minute = 1; minute <= 90; minute++) {
    for (const [side] of sides) {
      const { lineup, id } = side.team;
      const index = Math.floor(incidentRng() * lineup.length);
      const roll = incidentRng();
      const severityRoll = incidentRng();
      const player = lineup[index];
      if (!player) continue;

      const incidents = rollIncident(player, side.pressingLevel, side.booked.has(player.id), side.lineupShare, roll, severityRoll);
      for (const incident of incidents) {
        events.push({ ...incident, minute, teamId: id });
        if (incident.type === "yellow") {
          side.booked.add(player.id);
        } else {
          lineup.splice(index, 1);
          side.lineupShare = lineup.length / side.startingSize;
        }
      }
    }

    const phase = minute <= TACTIC_EFFECTS.pressingSwitchMinute ? "early" : "late";
    for (const [side, opponent] of sides) {
      // Her dakika iki takım için aynı sayıda çekiliş yapılır.
      const attackRoll = rng();
      const goalRoll = rng();
      const scorerRoll = rng();
      if (attackRoll >= side.attacksPerMinute * side.pressing[phase] * side.lineupShare) continue;

      const strengthDifference = side.attack * side.lineupShare - side.opponentDefense * opponent.lineupShare;
      const baseQuality = Math.min(0.25, Math.max(0.05, 0.11 + strengthDifference * 0.006));
      if (goalRoll < baseQuality * side.qualityMultiplier) {
        const scorer = pickScorer(side.team, scorerRoll);
        events.push({ minute, type: "goal", teamId: side.team.id, playerId: scorer?.id });
        side.goals++;
      } else {
        events.push({ minute, type: "chance", teamId: side.team.id });
      }
    }
  }

  return {
    homeTeamId: home.team.id,
    awayTeamId: away.team.id,
    homeGoals: homeAttack.goals,
    awayGoals: awayAttack.goals,
    events,
  };
}
