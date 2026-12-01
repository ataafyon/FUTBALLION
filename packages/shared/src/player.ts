import { STARTING_ATTRIBUTE } from "./constants";
import type { Role } from "./role";

export type Position = "GK" | "DF" | "MF" | "FW";

export const POSITIONS: readonly Position[] = ["GK", "DF", "MF", "FW"];

export const POSITION_LABELS: Record<Position, string> = {
  GK: "Kaleci",
  DF: "Defans",
  MF: "Orta saha",
  FW: "Forvet",
};

/** Oyuncu özellikleri (GAME_DESIGN §3). Hepsi 1–100, başlangıçta 50. */
export interface PlayerAttributes {
  // Hücum
  finishing: number;
  shotPower: number;
  passing: number;
  dribbling: number;
  crossing: number;
  // Savunma
  tackling: number;
  marking: number;
  heading: number;
  // Fizik
  pace: number;
  strength: number;
  stamina: number;
  // Zihinsel
  positioning: number;
  decisions: number;
  leadership: number;
  // Kaleci
  reflexes: number;
  handling: number;
  goalkeeperPositioning: number;
}

export type AttributeKey = keyof PlayerAttributes;

export type AttributeGroup = "attack" | "defense" | "physical" | "mental" | "goalkeeping";

export const ATTRIBUTE_GROUPS: Record<
  AttributeGroup,
  { label: string; attributes: readonly AttributeKey[] }
> = {
  attack: {
    label: "Hücum",
    attributes: ["finishing", "shotPower", "passing", "dribbling", "crossing"],
  },
  defense: { label: "Savunma", attributes: ["tackling", "marking", "heading"] },
  physical: { label: "Fizik", attributes: ["pace", "strength", "stamina"] },
  mental: { label: "Zihinsel", attributes: ["positioning", "decisions", "leadership"] },
  goalkeeping: {
    label: "Kaleci",
    attributes: ["reflexes", "handling", "goalkeeperPositioning"],
  },
};

export const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  finishing: "Bitiricilik",
  shotPower: "Şut gücü",
  passing: "Pas",
  dribbling: "Dribbling",
  crossing: "Orta",
  tackling: "Top kapma",
  marking: "Markaj",
  heading: "Kafa vuruşu",
  pace: "Hız",
  strength: "Güç",
  stamina: "Dayanıklılık",
  positioning: "Pozisyon alma",
  decisions: "Karar verme",
  leadership: "Liderlik",
  reflexes: "Refleks",
  handling: "Elle oyun",
  goalkeeperPositioning: "Kaleci pozisyonu",
};

/** Yeni oluşturulan her oyuncunun özellikleri: hepsi 50. */
export const STARTING_ATTRIBUTES: Readonly<PlayerAttributes> = Object.freeze({
  finishing: STARTING_ATTRIBUTE,
  shotPower: STARTING_ATTRIBUTE,
  passing: STARTING_ATTRIBUTE,
  dribbling: STARTING_ATTRIBUTE,
  crossing: STARTING_ATTRIBUTE,
  tackling: STARTING_ATTRIBUTE,
  marking: STARTING_ATTRIBUTE,
  heading: STARTING_ATTRIBUTE,
  pace: STARTING_ATTRIBUTE,
  strength: STARTING_ATTRIBUTE,
  stamina: STARTING_ATTRIBUTE,
  positioning: STARTING_ATTRIBUTE,
  decisions: STARTING_ATTRIBUTE,
  leadership: STARTING_ATTRIBUTE,
  reflexes: STARTING_ATTRIBUTE,
  handling: STARTING_ATTRIBUTE,
  goalkeeperPositioning: STARTING_ATTRIBUTE,
});

/** Oyuncu görünümü. Değerler, arayüzdeki seçenek listelerinin sıra numaralarıdır. */
export interface PlayerAppearance {
  skinTone: number;
  hairStyle: number;
  hairColor: number;
  face: number;
}

export interface Injury {
  /** Kaç maç daha oynayamaz. */
  matchesRemaining: number;
}

/** Bir kulübün kadrosundaki oyuncu (tam model). */
export interface Player {
  id: string;
  clubId: string;
  firstName: string;
  lastName: string;
  position: Position;
  role: Role;
  /** 17–34 arası. Kuruluştan sonra kilitlenir. */
  age: number;
  shirtNumber: number;
  appearance: PlayerAppearance;
  attributes: PlayerAttributes;
  /** 0–100. Maç ve antrenmanla düşer, dinlenince yenilenir. */
  condition: number;
  conditionUpdatedAt?: string;
  /** 0–100. */
  morale: number;
  injury: Injury | null;
  /** Kart cezası: kaç maç daha oynayamaz. */
  suspensionMatches: number;
  /** Sezon boyunca biriken sarı kart. */
  yellowCards: number;
  /** Maç günü başına maaş. */
  salary: number;
  /** Kalan sözleşme yılı. */
  contractYears: number;
}

/**
 * Maç motorunun ihtiyaç duyduğu hafif oyuncu bilgisi.
 * `rating`, oyuncunun mevkisine göre özelliklerinden hesaplanan genel güçtür (1–100).
 */
export interface MatchPlayer {
  id: string;
  name: string;
  position: Position;
  rating: number;
}
