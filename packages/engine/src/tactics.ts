import { DEFAULT_TEAM_INSTRUCTIONS, type Formation, type MatchPlayer, type PlayerAttributes, type Role, type SubstitutionRule, type Team, type TeamInstructions } from "@futballion/shared";

export interface SimulationPlayer extends MatchPlayer {
  attributes?: Readonly<Partial<PlayerAttributes>>;
  role?: Role;
  age?: number;
  /** 0–100 arası kondisyon. Verilmezse 100 kabul edilir. */
  condition?: number;
}

export interface SimulationTeam extends Team {
  lineup: SimulationPlayer[];
  substitutes?: (SimulationPlayer & { number?: number })[];
  substitutionPlan?: SubstitutionRule[];
}

export interface MatchSide {
  team: SimulationTeam;
  formation?: Formation;
  instructions?: TeamInstructions;
}

export const TACTIC_EFFECTS = {
  // Mevcut kadro seçicilerinin kullandığı hat sayıları.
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
  style: {
    attacking: { attacks: 1.07 },
    balanced: { attacks: 1 },
    defensive: { attacks: 0.93 },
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
    high: { opponentAttacks: 0.94 },
    medium: { opponentAttacks: 1 },
    low: { opponentAttacks: 1.06 },
  },
  passing: {
    short: { attacks: 0.95 },
    mixed: { attacks: 1 },
    long: { attacks: 1.06 },
  },
} as const;

export function resolveTactics({ instructions = DEFAULT_TEAM_INSTRUCTIONS }: MatchSide) {
  return {
    instructions,
    style: TACTIC_EFFECTS.style[instructions.style],
    pressing: TACTIC_EFFECTS.pressing[instructions.pressing],
    pressingLevel: instructions.pressing,
    tempo: TACTIC_EFFECTS.tempo[instructions.tempo],
    defensiveLine: TACTIC_EFFECTS.defensiveLine[instructions.defensiveLine],
    passing: TACTIC_EFFECTS.passing[instructions.passing],
  };
}
