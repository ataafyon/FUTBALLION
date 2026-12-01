import type { MatchPlayer } from "./player";
import type { Role } from "./role";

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
  playerNames?: Record<string, string>;
  substitutes?: Record<string, { name: string; number?: number }>;
  lineups?: Partial<Record<"home" | "away", {
    formation: import("./tactic").Formation;
    playerIds: readonly (string | null)[];
  }>>;
  /** Maç analizi (GEL-05). Motor sonucu değiştirmeden hesaplar; eski maçlarda yoktur. */
  analysis?: MatchAnalysis;
}

export type AnalysisSide = "home" | "away";
export type AttackCorridor = "left" | "center" | "right";

/**
 * GEL-05 "Neden kazandın / kaybettin": yalnızca sahaya yansıyan olgular.
 * Rakibin taktik ayarları burada yoktur; öneri veya yorum üretilmez.
 */
export interface MatchAnalysis {
  /**
   * 30 bölge (indeks = band * 5 + lane), ev sahibinin bakışıyla: band 0 ev sahibinin kendi kalesi,
   * band 5 rakip kale; lane 0 ev sahibinin solu. Değer: ev sahibinin o bölgedeki güç payı (0–1),
   * maç boyunca dakika ortalaması. Deplasmanın payı 1 − değer.
   */
  zoneControl: number[];
  /** Açık oyun atakları: takımın kendi bakışıyla sol (lane 0–1), merkez (2), sağ (3–4); kaçı şutla bitti. */
  corridors: Record<AnalysisSide, Record<AttackCorridor, { attacks: number; shots: number }>>;
  /** Mevkisi dışında oynayanlar (uyum < 1): doğal rolü, oynadığı yer ve uyumu (0–1). */
  roleFit: Record<AnalysisSide, { playerId: string; role: Role; slotRole: Role; fit: number }[]>;
  /** Oyuncu başına beklenen tehdit (xT) artışı: açık oyun ataklarında topu daha tehlikeli bölgeye taşıma payı. */
  threat: Record<string, number>;
}
