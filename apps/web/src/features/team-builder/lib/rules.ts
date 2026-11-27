// Kulüp kurma kuralları (GAME_DESIGN §1–2).
// Saf fonksiyonlar: ileride sunucuda da aynı kurallarla doğrulama yapılacak.

import {
  MIN_GOALKEEPERS_AT_CREATION,
  PLAYER_MAX_AGE,
  PLAYER_MIN_AGE,
  POSITIONS,
  SQUAD_SIZE_AT_CREATION,
  type Position,
} from "@futballion/shared";
import type { ClubDraft, PlayerDraft, ValidationIssue } from "./types";

export const CLUB_NAME_MIN = 3;
export const CLUB_NAME_MAX = 24;
export const PERSON_NAME_MIN = 2;
export const PERSON_NAME_MAX = 20;
export const SHIRT_MIN = 1;
export const SHIRT_MAX = 99;

const CLUB_NAME_PATTERN = /^[\p{L}\p{N} .'-]+$/u;
const SHORT_NAME_PATTERN = /^[A-ZÇĞİÖŞÜ]{3}$/u;
const PERSON_NAME_PATTERN = /^[\p{L} .'-]+$/u;

export function countByPosition(players: PlayerDraft[]): Record<Position, number> {
  const counts = Object.fromEntries(POSITIONS.map((p) => [p, 0])) as Record<Position, number>;
  for (const p of players) counts[p.position]++;
  return counts;
}

export function validateClubInfo(draft: Pick<ClubDraft, "name" | "shortName">): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const name = draft.name.trim();
  if (name.length < CLUB_NAME_MIN || name.length > CLUB_NAME_MAX) {
    issues.push({
      field: "name",
      message: `Kulüp adı ${CLUB_NAME_MIN}–${CLUB_NAME_MAX} karakter olmalı.`,
    });
  } else if (!CLUB_NAME_PATTERN.test(name)) {
    issues.push({ field: "name", message: "Kulüp adında sadece harf, rakam, boşluk ve . ' - olabilir." });
  }
  if (!SHORT_NAME_PATTERN.test(draft.shortName)) {
    issues.push({ field: "shortName", message: "Kısaltma tam 3 büyük harf olmalı (ör. YLD)." });
  }
  return issues;
}

function validatePersonName(value: string, label: string): string | null {
  const v = value.trim();
  if (v.length < PERSON_NAME_MIN || v.length > PERSON_NAME_MAX) {
    return `${label} ${PERSON_NAME_MIN}–${PERSON_NAME_MAX} karakter olmalı.`;
  }
  if (!PERSON_NAME_PATTERN.test(v)) return `${label} sadece harf içermeli.`;
  return null;
}

export function validatePlayer(player: PlayerDraft): string[] {
  const errors: string[] = [];
  const first = validatePersonName(player.firstName, "İsim");
  if (first) errors.push(first);
  const last = validatePersonName(player.lastName, "Soyisim");
  if (last) errors.push(last);
  if (!Number.isInteger(player.age) || player.age < PLAYER_MIN_AGE || player.age > PLAYER_MAX_AGE) {
    errors.push(`Yaş ${PLAYER_MIN_AGE}–${PLAYER_MAX_AGE} arası olmalı.`);
  }
  if (
    !Number.isInteger(player.shirtNumber) ||
    player.shirtNumber < SHIRT_MIN ||
    player.shirtNumber > SHIRT_MAX
  ) {
    errors.push(`Forma numarası ${SHIRT_MIN}–${SHIRT_MAX} arası olmalı.`);
  }
  return errors;
}

export function validateSquad(players: PlayerDraft[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (players.length !== SQUAD_SIZE_AT_CREATION) {
    issues.push({
      field: "squad",
      message: `Kadroda tam ${SQUAD_SIZE_AT_CREATION} oyuncu olmalı (şu an ${players.length}).`,
    });
  }

  const gk = countByPosition(players).GK;
  if (gk < MIN_GOALKEEPERS_AT_CREATION) {
    issues.push({
      field: "squad",
      message: `En az ${MIN_GOALKEEPERS_AT_CREATION} kaleci olmalı (şu an ${gk}).`,
    });
  }

  const seen = new Map<number, string>();
  for (const p of players) {
    for (const message of validatePlayer(p)) {
      issues.push({ field: `player:${p.key}`, message });
    }
    const other = seen.get(p.shirtNumber);
    if (other !== undefined) {
      issues.push({ field: `player:${p.key}`, message: `${p.shirtNumber} numarası başka bir oyuncuda var.` });
    } else {
      seen.set(p.shirtNumber, p.key);
    }
  }

  return issues;
}

export function validateClubDraft(draft: ClubDraft): ValidationIssue[] {
  return [...validateClubInfo(draft), ...validateSquad(draft.players)];
}

/** Kısaltma önerisi: kulüp adının ilk 3 harfi, büyük harf (Türkçe kurallarla). */
export function suggestShortName(name: string): string {
  return name
    .replace(/[^\p{L}]/gu, "")
    .slice(0, 3)
    .toLocaleUpperCase("tr-TR");
}

/** Boşta kalan en küçük forma numarası. */
export function nextFreeShirtNumber(players: PlayerDraft[]): number {
  const used = new Set(players.map((p) => p.shirtNumber));
  for (let n = SHIRT_MIN; n <= SHIRT_MAX; n++) if (!used.has(n)) return n;
  return SHIRT_MAX;
}
