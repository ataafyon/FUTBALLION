import type { PlayerAppearance } from "@futballion/shared";
import { createPlayerNames } from "./names";
import { createRng } from "./rng";

export interface YouthProfile {
  first_name: string;
  last_name: string;
  appearance: PlayerAppearance;
}

/** Metinden 32 bitlik tohum (FNV-1a). */
function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Akademiden çıkan oyuncunun adı ve görünümü. Aynı yetiştirme kimliği her zaman
 * aynı oyuncuyu verir. Yaş, rol ve özellikler veritabanındaki yetiştirme kaydından gelir.
 */
export function generateYouthProfile(trainingId: string): YouthProfile {
  const rng = createRng(seedFrom(trainingId));
  const names = createPlayerNames();
  const { firstName, lastName } = names[Math.floor(rng() * names.length)]!;
  return {
    first_name: firstName,
    last_name: lastName,
    appearance: {
      skinTone: Math.floor(rng() * 6),
      hairStyle: Math.floor(rng() * 8),
      hairColor: Math.floor(rng() * 6),
      face: Math.floor(rng() * 6),
    },
  };
}
