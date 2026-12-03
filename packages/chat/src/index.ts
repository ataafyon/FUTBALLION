import { PROFANITY_WORDS } from "./profanity";

type MessageResult = { ok: true } | { ok: false; message: string };

export interface ChatHistoryEntry {
  readonly text: string;
  /** Unix zamanı, milisaniye. */
  readonly sentAt: number;
}

// Görünmez karakterler: biçim karakterleri (sıfır genişlikli boşluk, birleştiriciler, BOM…),
// Hangul dolgu harfleri ve Braille boşluğu. Sadece boşluk kontrolünde yok sayılır; mesaj değişmez.
const INVISIBLE = /[\p{Cf}ᅟᅠㅤﾠ⠀]/gu;

export function validateMessage(text: string): MessageResult {
  const normalized = text.normalize("NFC");
  if (!normalized.replace(INVISIBLE, "").trim()) {
    return { ok: false, message: "Mesaj boş olamaz." };
  }
  if ([...normalized].length > 280) {
    return { ok: false, message: "Mesaj en fazla 280 karakter olabilir." };
  }
  if (/(\p{L})\1{9}/iu.test(normalized.toLocaleLowerCase("tr"))) {
    return { ok: false, message: "Aynı harfi art arda 10 kez veya daha fazla yazamazsın." };
  }
  return { ok: true };
}

function normalizeProfanity(word: string): string {
  return word.normalize("NFC").toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/[ö0]/g, "o")
    .replace(/ü/g, "u");
}

const profanity = new Set<string>(PROFANITY_WORDS.map(normalizeProfanity));

// Harf sadeleştirince küfre benzeyen masum kelimeler (ör. "şık", "sık" → "sik").
const INNOCENT_WORDS = new Set(["şık", "şıkça", "şıklık", "şik", "sık"]);

export function filterProfanity(text: string): string {
  return text.replace(/[\p{L}\p{M}\p{N}_]+/gu, (word) =>
    !INNOCENT_WORDS.has(word.normalize("NFC").toLocaleLowerCase("tr")) && profanity.has(normalizeProfanity(word))
      ? "***"
      : word,
  );
}

/** Tekrar kontrolü için: görünmez karakterler ve baştaki/sondaki boşluk yok sayılır. */
function repeatKey(text: string): string {
  return text.normalize("NFC").replace(INVISIBLE, "").trim();
}

/**
 * Geçmiş, bu menajerin kabul edilen mesajlarını eskiden yeniye sıralar.
 * Son öğe, gönderilmek istenen mesajdır. now milisaniye cinsindendir.
 */
export function rateLimit(history: readonly ChatHistoryEntry[], now: number): MessageResult {
  const candidate = history.at(-1);
  if (!candidate) return { ok: true };

  const previous = history.at(-2);
  if (previous && repeatKey(previous.text) === repeatKey(candidate.text)) {
    return { ok: false, message: "Aynı mesajı art arda gönderemezsin." };
  }

  const recentCount = history.slice(0, -1).filter(({ sentAt }) =>
    sentAt > now - 10_000 && sentAt <= now,
  ).length;
  if (recentCount >= 3) {
    return { ok: false, message: "10 saniyede en fazla 3 mesaj gönderebilirsin." };
  }
  return { ok: true };
}

// "Ibrahim" Türkçe küçük harfte "ıbrahim" olur; etiketlemede ı ile i aynı sayılır.
function normalizeName(name: string): string {
  return name.normalize("NFC").toLocaleLowerCase("tr").normalize("NFC").replace(/ı/g, "i");
}

/** Bilinen adları mesajdaki ilk geçiş sırasıyla, birer kez döndürür. */
export function mentions(text: string, managerNames: readonly string[]): string[] {
  const names = new Map<string, string>();
  for (const name of managerNames) {
    const normalized = normalizeName(name.trim());
    if (normalized && !names.has(normalized)) names.set(normalized, name);
  }
  if (names.size === 0) return [];

  const alternatives = [...names.keys()]
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"))
    .join("|");
  const wordCharacters = "[\\p{L}\\p{M}\\p{N}_@]";
  const pattern = new RegExp("(?<!" + wordCharacters + ")@(" + alternatives + ")(?!" + wordCharacters + ")", "gu");
  const found = new Set<string>();
  for (const [, match] of normalizeName(text).matchAll(pattern)) {
    const name = names.get(match ?? "");
    if (name !== undefined) found.add(name);
  }
  return [...found];
}
