import type { Player, Position, Team } from "@futballion/shared";

// Kurgusal örnek takımlar — sadece motorun çalıştığını göstermek için.
// Gerçek veri ileride veritabanından (Supabase) gelecek.

const FORMATION: Position[] = ["GK", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "FW", "FW", "FW"];

function makeTeam(id: string, name: string, names: string[], baseRating: number): Team {
  const lineup: Player[] = FORMATION.map((position, i) => ({
    id: `${id}-${i}`,
    name: names[i] ?? `Oyuncu ${i + 1}`,
    position,
    rating: baseRating + ((i * 7) % 9) - 4,
    age: 20 + ((i * 5) % 13),
  }));
  return { id, name, lineup };
}

export const HOME_TEAM = makeTeam(
  "yildiz",
  "Yıldızspor",
  ["Kaan", "Emre", "Baran", "Deniz", "Mert", "Arda", "Kerem", "Tuna", "Efe", "Ozan", "Berk"],
  72,
);

export const AWAY_TEAM = makeTeam(
  "liman",
  "Liman FK",
  ["Cem", "Onur", "Alp", "Sarp", "Umut", "Doruk", "Ege", "Batu", "Rüzgar", "Koray", "Mete"],
  68,
);
