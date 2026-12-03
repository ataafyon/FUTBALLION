import {
  MIN_GOALKEEPERS_AT_CREATION,
  PLAYER_MAX_AGE,
  PLAYER_MIN_AGE,
  POSITIONS,
  SQUAD_SIZE_AT_CREATION,
  STARTING_ATTRIBUTE,
  STARTING_ATTRIBUTES,
  type PlayerAppearance,
} from "@futballion/shared";

export interface ValidationIssue {
  field: string;
  message: string;
}

export type ValidationResult = { ok: true } | { ok: false; issues: ValidationIssue[] };

const CLUB_NAME = /^[\p{L}\p{N} .'-]+$/u;
const PERSON_NAME = /^[\p{L} .'-]+$/u;
const SHORT_NAME = /^[A-ZÇĞİÖŞÜ]{3}$/u;
const SHIRT_MIN = 1;
const SHIRT_MAX = 99;
const ATTRIBUTE_KEYS = Object.keys(STARTING_ATTRIBUTES);

// Sihirbazdaki görünüm seçeneklerinin sayıları.
const APPEARANCE_OPTIONS: Record<keyof PlayerAppearance, number> = {
  skinTone: 6,
  hairStyle: 8,
  hairColor: 6,
  face: 6,
};

type Report = (field: string, message: string) => void;

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function checkFields(value: Record<string, unknown>, allowed: readonly string[], report: Report) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) report(key, "Bilinmeyen alan.");
  }
}

function checkName(
  value: unknown, label: string, min: number, max: number, pattern: RegExp,
  allowedCharacters: string, report: (message: string) => void,
) {
  // Bazı cihazlar "ü" harfini "u + ¨" (NFD) gönderir; desen birleşik harf bekler.
  const name = typeof value === "string" ? value.normalize("NFC").trim() : "";
  const length = [...name].length;
  if (length < min || length > max) {
    report(`${label} ${min}–${max} karakter olmalı.`);
  } else if (!pattern.test(name)) {
    report(`${label} yalnızca ${allowedCharacters} içerebilir.`);
  }
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function checkColor(value: unknown, field: string, report: Report) {
  if (typeof value !== "string" || value.length !== 7 || !/^#[0-9a-f]{6}$/i.test(value)) {
    report(field, "Renk #rrggbb biçiminde olmalı.");
  }
}

function checkCrest(value: unknown, report: Report) {
  if (!isRecord(value)) {
    report("crest", "Logo bir nesne olmalı.");
    return;
  }

  const crestField: Report = (field, message) => report(`crest.${field}`, message);
  if (value.type === "uploaded") {
    checkFields(value, ["type", "url"], crestField);
    if (typeof value.url !== "string" || value.url.trim().length === 0) {
      crestField("url", "Logo adresi boş olmayan bir metin olmalı.");
    }
    return;
  }
  if (value.type !== "designed") {
    crestField("type", "Geçerli bir logo türü seçilmeli.");
    return;
  }

  const options = {
    shape: ["shield", "round", "diamond", "hexagon", "classic"],
    pattern: ["solid", "stripes", "hoops", "diagonal", "halves", "chevron"],
    symbol: ["none", "lion", "eagle", "wolf", "bull", "star", "crown", "ball", "anchor", "lightning"],
  };
  const colors = ["primaryColor", "secondaryColor", "accentColor"];
  checkFields(value, ["type", "text", ...Object.keys(options), ...colors], crestField);
  for (const [field, choices] of Object.entries(options)) {
    const choice = value[field];
    if (typeof choice !== "string" || !choices.includes(choice)) {
      crestField(field, "Geçerli bir logo seçeneği kullanılmalı.");
    }
  }
  for (const field of colors) checkColor(value[field], field, crestField);
  if (typeof value.text !== "string") crestField("text", "Logo yazısı metin olmalı.");
}

/** Kulüp kimliğini ve varsa forma renkleriyle logoyu doğrular. */
export function validateClubPayload(club: unknown): ValidationResult {
  if (!isRecord(club)) return { ok: false, issues: [{ field: "club", message: "Kulüp bir nesne olmalı." }] };

  const issues: ValidationIssue[] = [];
  const report: Report = (field, message) => issues.push({ field, message });
  const colors = ["primaryColor", "secondaryColor"];
  checkFields(club, ["name", "shortName", "crest", ...colors], report);
  checkName(club.name, "Kulüp adı", 3, 24, CLUB_NAME, "harf, rakam, boşluk, nokta, kesme ve kısa çizgi",
    (message) => report("name", message));
  if (typeof club.shortName !== "string" || club.shortName.length !== 3 || !SHORT_NAME.test(club.shortName)) {
    report("shortName", "Kısaltma tam 3 büyük harf olmalı (ör. YLD).");
  }
  for (const field of colors) {
    if (Object.hasOwn(club, field)) checkColor(club[field], field, report);
  }
  if (Object.hasOwn(club, "crest")) checkCrest(club.crest, report);
  return issues.length === 0 ? { ok: true } : { ok: false, issues };
}

function checkAttributes(value: unknown, report: Report) {
  if (!isRecord(value)) {
    report("attributes", "Oyuncu özellikleri bir nesne olmalı.");
    return;
  }
  checkFields(value, ATTRIBUTE_KEYS, (field, message) => report(`attributes.${field}`, message));
  for (const key of ATTRIBUTE_KEYS) {
    if (value[key] !== STARTING_ATTRIBUTE) {
      report(`attributes.${key}`, `Başlangıç özelliği ${STARTING_ATTRIBUTE} olmalı.`);
    }
  }
}

function checkAppearance(value: unknown, report: Report) {
  if (!isRecord(value)) {
    report("appearance", "Oyuncu görünümü bir nesne olmalı.");
    return;
  }
  checkFields(value, Object.keys(APPEARANCE_OPTIONS), (field, message) => report(`appearance.${field}`, message));
  for (const [field, count] of Object.entries(APPEARANCE_OPTIONS)) {
    if (!isIntegerInRange(value[field], 0, count - 1)) {
      report(`appearance.${field}`, "Geçerli bir görünüm seçeneği kullanılmalı.");
    }
  }
}

/** Oyuncu alanlarını ve kuruluş kadrosunun tamamına uygulanan kuralları doğrular. */
export function validateSquadPayload(players: unknown): ValidationResult {
  if (!Array.isArray(players)) return { ok: false, issues: [{ field: "squad", message: "Kadro bir liste olmalı." }] };
  if (players.length !== SQUAD_SIZE_AT_CREATION) {
    return { ok: false, issues: [{
      field: "squad",
      message: `Kadroda tam ${SQUAD_SIZE_AT_CREATION} oyuncu olmalı (şu an ${players.length}).`,
    }] };
  }

  const issues: ValidationIssue[] = [];
  const numbers = new Set<number>();
  let goalkeepers = 0;
  for (let index = 0; index < players.length; index++) {
    const player: unknown = players[index];
    const path = `players.${index}`;
    if (!isRecord(player)) {
      issues.push({ field: path, message: "Oyuncu bir nesne olmalı." });
      continue;
    }

    const report: Report = (field, message) => issues.push({ field: `${path}.${field}`, message });
    checkFields(player, ["firstName", "lastName", "position", "age", "shirtNumber", "appearance", "attributes"], report);
    const personCharacters = "harf, boşluk, nokta, kesme ve kısa çizgi";
    checkName(player.firstName, "İsim", 2, 20, PERSON_NAME, personCharacters, (message) => report("firstName", message));
    checkName(player.lastName, "Soyisim", 2, 20, PERSON_NAME, personCharacters, (message) => report("lastName", message));
    if (!POSITIONS.some((position) => position === player.position)) {
      report("position", "Geçerli bir mevki seçilmeli.");
    }
    if (player.position === "GK") goalkeepers++;
    if (!isIntegerInRange(player.age, PLAYER_MIN_AGE, PLAYER_MAX_AGE)) {
      report("age", `Yaş ${PLAYER_MIN_AGE}–${PLAYER_MAX_AGE} arasında bir tam sayı olmalı.`);
    }
    const number = player.shirtNumber;
    if (!isIntegerInRange(number, SHIRT_MIN, SHIRT_MAX)) {
      report("shirtNumber", `Forma numarası ${SHIRT_MIN}–${SHIRT_MAX} arasında bir tam sayı olmalı.`);
    } else if (numbers.has(number)) {
      report("shirtNumber", `${number} numarası başka bir oyuncuda var.`);
    } else {
      numbers.add(number);
    }
    checkAttributes(player.attributes, report);
    if (Object.hasOwn(player, "appearance")) checkAppearance(player.appearance, report);
  }

  if (goalkeepers < MIN_GOALKEEPERS_AT_CREATION) {
    issues.push({
      field: "squad",
      message: `En az ${MIN_GOALKEEPERS_AT_CREATION} kaleci olmalı (şu an ${goalkeepers}).`,
    });
  }
  return issues.length === 0 ? { ok: true } : { ok: false, issues };
}
