import type { MatchPlayer } from "./player";

/** Maç motoruna verilen takım: o maçta sahaya çıkan 11 oyuncu. */
export interface Team {
  id: string;
  name: string;
  lineup: MatchPlayer[];
}

export type MatchEventType = "goal" | "chance";

export interface MatchEvent {
  minute: number;
  type: MatchEventType;
  teamId: string;
  playerId?: string;
}

export interface MatchResult {
  homeTeamId: string;
  awayTeamId: string;
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
}
