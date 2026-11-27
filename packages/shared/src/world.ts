import type { MatchResult } from "./match";

/** 1 = 1. Lig (en üst), 3 = 3. Lig. */
export type LeagueTier = 1 | 2 | 3;

export interface World {
  id: string;
  name: string;
  /** Arkadaşların katılması için davet kodu. */
  inviteCode: string;
  createdAt: string;
  /** 1'den başlar. */
  seasonNumber: number;
  /** 3 lig, kademe sırasıyla. */
  leagueIds: string[];
}

export interface League {
  id: string;
  worldId: string;
  tier: LeagueTier;
  name: string;
  /** 16 kulüp. */
  clubIds: string[];
}

export interface Fixture {
  id: string;
  leagueId: string;
  season: number;
  /** 1–30 */
  round: number;
  /** Başlama zamanı (ISO tarih, 21:00 Europe/Istanbul). */
  kickoffAt: string;
  homeClubId: string;
  awayClubId: string;
  /** Maç motoru için seed; maç tekrar hesaplansa da sonuç değişmez. */
  seed: number;
  /** Oynanmadıysa null. */
  result: MatchResult | null;
}

export interface StandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}
