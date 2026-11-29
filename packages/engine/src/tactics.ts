import { DEFAULT_TEAM_INSTRUCTIONS, type Formation, type MatchPlayer, type PlayerAttributes, type Team, type TeamInstructions } from "@futballion/shared";

export interface SimulationPlayer extends MatchPlayer {
  attributes?: Readonly<Partial<PlayerAttributes>>;
  age?: number;
  /** 0–100 arası kondisyon. Verilmezse 100 kabul edilir. */
  condition?: number;
}

export interface SimulationTeam extends Team {
  lineup: SimulationPlayer[];
}

export interface MatchSide {
  team: SimulationTeam;
  formation?: Formation;
  instructions?: TeamInstructions;
}

export const TACTIC_EFFECTS = {
  // Dizilişteki oyuncu sayıları. 4-2-3-1'de hücumcu orta saha üçlüsü MF sayılır.
  formation: {
    "4-4-2": { DF: 4, MF: 4, FW: 2 },
    "4-3-3": { DF: 4, MF: 3, FW: 3 },
    "4-2-3-1": { DF: 4, MF: 5, FW: 1 },
    "3-5-2": { DF: 3, MF: 5, FW: 2 },
    "5-3-2": { DF: 5, MF: 3, FW: 2 },
    "4-5-1": { DF: 4, MF: 5, FW: 1 },
    "3-4-3": { DF: 3, MF: 4, FW: 3 },
    "4-1-4-1": { DF: 4, MF: 5, FW: 1 },
    "4-1-2-1-2": { DF: 4, MF: 4, FW: 2 },
    "5-4-1": { DF: 5, MF: 4, FW: 1 },
    "3-4-2-1": { DF: 3, MF: 6, FW: 1 },
  } satisfies Record<Formation, { DF: number; MF: number; FW: number }>,
  // 4-4-2'ye göre her ilave oyuncunun takım gücüne oransal etkisi.
  formationStrength: {
    attack: { DF: -0.015, MF: 0.005, FW: 0.025 },
    defense: { DF: 0.025, MF: 0.005, FW: -0.015 },
  },
  // 1 nötr çarpandır. concededQuality rakibin atak başına gol ihtimalini değiştirir.
  style: {
    attacking: { attacks: 1.07, concededQuality: 1.07 },
    balanced: { attacks: 1, concededQuality: 1 },
    defensive: { attacks: 0.93, concededQuality: 0.93 },
  },
  // Pres, kendi atak sıklığını ilk 60 ve son 30 dakikada ayrı ayrı değiştirir.
  pressingSwitchMinute: 60,
  pressing: {
    high: { early: 1.07, late: 0.87 },
    medium: { early: 1, late: 1 },
    low: { early: 0.96, late: 1.07 },
  },
  // İki takımın tempo çarpanı her iki tarafın atak sıklığına birlikte uygulanır.
  tempo: { high: 1.06, medium: 1, low: 0.94 },
  defensiveLine: {
    high: { opponentAttacks: 0.94, concededQuality: 1.06 },
    medium: { opponentAttacks: 1, concededQuality: 1 },
    low: { opponentAttacks: 1.06, concededQuality: 0.94 },
  },
  passing: {
    short: { attacks: 0.95, quality: 1.06 },
    mixed: { attacks: 1, quality: 1 },
    long: { attacks: 1.06, quality: 0.95 },
  },
} as const;

export function resolveTactics({ formation = "4-4-2", instructions = DEFAULT_TEAM_INSTRUCTIONS }: MatchSide) {
  const counts = TACTIC_EFFECTS.formation[formation];
  const baseline = TACTIC_EFFECTS.formation["4-4-2"];
  const { attack, defense } = TACTIC_EFFECTS.formationStrength;
  const df = counts.DF - baseline.DF;
  const mf = counts.MF - baseline.MF;
  const fw = counts.FW - baseline.FW;

  return {
    attackStrength: 1 + df * attack.DF + mf * attack.MF + fw * attack.FW,
    defenseStrength: 1 + df * defense.DF + mf * defense.MF + fw * defense.FW,
    style: TACTIC_EFFECTS.style[instructions.style],
    pressing: TACTIC_EFFECTS.pressing[instructions.pressing],
    pressingLevel: instructions.pressing,
    tempo: TACTIC_EFFECTS.tempo[instructions.tempo],
    defensiveLine: TACTIC_EFFECTS.defensiveLine[instructions.defensiveLine],
    passing: TACTIC_EFFECTS.passing[instructions.passing],
  };
}
