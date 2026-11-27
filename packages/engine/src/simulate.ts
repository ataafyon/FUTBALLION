import type { MatchEvent, MatchPlayer, MatchResult, Team } from "@futballion/shared";
import { createRng } from "./rng";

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

function pickScorer(team: Team, rng: () => number): MatchPlayer | undefined {
  const weights: Record<MatchPlayer["position"], number> = { FW: 6, MF: 3, DF: 1, GK: 0 };
  const total = team.lineup.reduce((s, p) => s + weights[p.position], 0);
  let roll = rng() * total;
  for (const p of team.lineup) {
    roll -= weights[p.position];
    if (roll <= 0 && weights[p.position] > 0) return p;
  }
  return team.lineup[0];
}

/**
 * Bir maçı simüle eder. Saf fonksiyon: aynı girdi + aynı seed = aynı sonuç.
 */
export function simulateMatch(home: Team, away: Team, seed: number): MatchResult {
  const rng = createRng(seed);
  const h = teamStrength(home);
  const a = teamStrength(away);
  const events: MatchEvent[] = [];
  let homeGoals = 0;
  let awayGoals = 0;

  const sides = [
    { team: home, atk: h.attack + HOME_ADVANTAGE, def: a.defense, isHome: true },
    { team: away, atk: a.attack, def: h.defense + HOME_ADVANTAGE / 2, isHome: false },
  ];

  for (const side of sides) {
    // Güç farkı gol olasılığını belirler (yaklaşık %5–%25 arası).
    const diff = side.atk - side.def;
    const goalChance = Math.min(0.25, Math.max(0.05, 0.11 + diff * 0.006));
    for (let i = 0; i < ATTACKS_PER_TEAM; i++) {
      const minute = 1 + Math.floor(rng() * 90);
      if (rng() < goalChance) {
        const scorer = pickScorer(side.team, rng);
        events.push({ minute, type: "goal", teamId: side.team.id, playerId: scorer?.id });
        if (side.isHome) homeGoals++;
        else awayGoals++;
      } else {
        events.push({ minute, type: "chance", teamId: side.team.id });
      }
    }
  }

  events.sort((x, y) => x.minute - y.minute);
  return { homeTeamId: home.id, awayTeamId: away.id, homeGoals, awayGoals, events };
}
