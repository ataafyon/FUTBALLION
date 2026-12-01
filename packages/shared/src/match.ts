import type { MatchPlayer } from "./player";

/** Maç motoruna verilen takım: o maçta sahaya çıkan 11 oyuncu. */
export interface Team {
  id: string;
  name: string;
  lineup: MatchPlayer[];
}

/** "yellow" | "red" | "injury" motor tarafından #27 (A2-03) ile üretilecek; ekranlar şimdiden gösterebilir. */
export type SetPieceType = "corner" | "free_kick" | "penalty";

export type MatchEventType = "goal" | "chance" | "yellow" | "red" | "injury" | SetPieceType | "penalty_missed" | "substitution";

export interface MatchEvent {
  minute: number;
  type: MatchEventType;
  teamId: string;
  playerId?: string;
  replacementId?: string;
  /** Kırmızı kart cezası veya sakatlık için: kaç maç oynayamaz. */
  matchesOut?: number;
  /** Gol veya pozisyon bir duran toptan geldiyse hangisi. */
  setPiece?: SetPieceType;
}

export interface MatchResult {
  homeTeamId: string;
  awayTeamId: string;
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  playerMinutes?: Record<string, number>;
  playerEnergy?: Record<string, number>;
  playerNames?: Record<string, string>;
  substitutes?: Record<string, { name: string; number?: number }>;
  lineups?: Partial<Record<"home" | "away", {
    formation: import("./tactic").Formation;
    playerIds: readonly (string | null)[];
  }>>;
}
