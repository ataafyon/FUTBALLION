// Yerel (tarayıcıda) demo sezonu — SÖZLEŞME.
// Fikstür (#30), puan durumu (#31), kulüp sayfası (#33) gibi ekranlar SADECE bu tipleri ve
// `useSeason()` hook'unu kullanır. İçerideki hesaplama #25 (A2-01) ile packages/matchday'e taşınacak;
// bu dosyadaki tipler ve hook'un dışa açık hali değişmeden kalmalı.

import type { Crest, Fixture, Player } from "@futballion/shared";

export interface SeasonClub {
  id: string;
  name: string;
  shortName: string;
  crest: Crest;
  /** Kullanıcının kendi kulübü mü? */
  isUser: boolean;
}

export interface LocalSeason {
  /** Sürüm: biçim değişirse eski kayıtlar yok sayılır. */
  version: 1;
  seed: number;
  season: number;
  leagueId: string;
  clubs: SeasonClub[];
  /** Kulüp id → oyuncular (bot kulüpler dahil). */
  players: Record<string, Player[]>;
  /** 240 maç; oynananların `result` alanı dolu. */
  fixtures: Fixture[];
  /** Sıradaki oynanacak hafta (1–30); 31 = sezon bitti. */
  nextRound: number;
}
