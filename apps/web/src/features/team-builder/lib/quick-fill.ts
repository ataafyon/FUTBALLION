// "Hızlı doldur": kurgusal isimlerle 25 oyuncu üretir. Menajer sonra hepsini düzenleyebilir.

import { createRng } from "@futballion/engine";
import { PLAYER_MAX_AGE, PLAYER_MIN_AGE, ROLES, type PlayerAppearance, type Role } from "@futballion/shared";
import type { PlayerDraft } from "./types";

// Bot kadrosuyla aynı dağılım (karar 0004 §2).
const QUICK_FILL_DISTRIBUTION: Record<Role, number> = {
  GK: 2, CB: 4, LB: 2, RB: 2, LWB: 0, RWB: 0, DM: 2, CM: 3,
  LM: 1, RM: 1, AM: 2, LW: 1, RW: 1, ST: 4,
};

const FIRST_NAMES = [
  "Arda", "Baran", "Berk", "Burak", "Can", "Cem", "Deniz", "Doruk", "Efe", "Ege",
  "Emir", "Emre", "Eren", "Furkan", "Görkem", "Hakan", "İlker", "Kaan", "Kerem", "Koray",
  "Mert", "Mete", "Onur", "Ozan", "Ömer", "Rüzgar", "Sarp", "Selim", "Serkan", "Taha",
  "Tuna", "Tolga", "Umut", "Utku", "Volkan", "Yağız", "Yiğit", "Yusuf", "Batu", "Alp",
];

const LAST_NAMES = [
  "Akın", "Aksoy", "Altun", "Arslan", "Aydın", "Bulut", "Çelik", "Demir", "Doğan", "Erdem",
  "Eren", "Güneş", "Işık", "Kaya", "Keskin", "Koç", "Korkmaz", "Kurt", "Özdemir", "Öztürk",
  "Polat", "Sarı", "Şahin", "Tekin", "Toprak", "Turan", "Uçar", "Ünal", "Yalçın", "Yıldız",
  "Yılmaz", "Yurt", "Zengin", "Tan", "Kılıç", "Duman", "Ateş", "Bozkurt", "Çakır", "Erol",
];

/** Görünüm seçeneklerinin sayısı (arayüzdeki listelerle aynı uzunlukta olmalı). */
export const APPEARANCE_OPTIONS: Record<keyof PlayerAppearance, number> = {
  skinTone: 6,
  hairStyle: 8,
  hairColor: 6,
  face: 6,
};

export function randomAppearance(rng: () => number): PlayerAppearance {
  return {
    skinTone: Math.floor(rng() * APPEARANCE_OPTIONS.skinTone),
    hairStyle: Math.floor(rng() * APPEARANCE_OPTIONS.hairStyle),
    hairColor: Math.floor(rng() * APPEARANCE_OPTIONS.hairColor),
    face: Math.floor(rng() * APPEARANCE_OPTIONS.face),
  };
}

function pick<T>(list: readonly T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)] as T;
}

export function quickFillSquad(seed: number): PlayerDraft[] {
  const rng = createRng(seed);
  const players: PlayerDraft[] = [];
  const usedNames = new Set<string>();
  let shirt = 1;

  for (const role of ROLES) {
    for (let i = 0; i < QUICK_FILL_DISTRIBUTION[role]; i++) {
      let firstName = pick(FIRST_NAMES, rng);
      let lastName = pick(LAST_NAMES, rng);
      // Aynı isim iki kez çıkmasın.
      for (let tries = 0; usedNames.has(`${firstName} ${lastName}`) && tries < 50; tries++) {
        firstName = pick(FIRST_NAMES, rng);
        lastName = pick(LAST_NAMES, rng);
      }
      usedNames.add(`${firstName} ${lastName}`);

      players.push({
        key: `p${seed}-${shirt}`,
        firstName,
        lastName,
        role,
        age: PLAYER_MIN_AGE + 1 + Math.floor(rng() * (PLAYER_MAX_AGE - PLAYER_MIN_AGE - 1)),
        shirtNumber: shirt,
        appearance: randomAppearance(rng),
      });
      shirt++;
    }
  }
  return players;
}
