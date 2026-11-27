// Ortak oyun tipleri. Bu dosya HERKESİN kullandığı sözleşmedir.
// Değiştirmek için ayrı bir issue açın (bkz. AGENTS.md → "Ortak dosyalar").

export type Position = "GK" | "DF" | "MF" | "FW";

export interface Player {
  id: string;
  name: string;
  position: Position;
  /** Genel güç, 1–100 arası. */
  rating: number;
  age: number;
}

export interface Team {
  id: string;
  name: string;
  /** Sahaya çıkan 11 oyuncu. */
  lineup: Player[];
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
