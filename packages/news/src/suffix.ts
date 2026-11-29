// Özel isimlere Türkçe hâl eki ekler: "Şafakspor'u", "Poyraz Gücü'ne", "Lodos SK'nın".
// Basit kurallar: büyük/küçük ünlü uyumu, kaynaştırma harfi (y/n) ve sertleşme (d/t).

export type GrammaticalCase = "genitive" | "accusative" | "dative" | "locative" | "ablative";

const VOWELS = "aeıioöuü";
const BACK_VOWELS = "aıou";
const ROUNDED_VOWELS = "oöuü";
const HIGH_VOWELS = "ıiuü";
/** "Fıstıkçı Şahap": bu harflerden sonra -de/-den → -te/-ten. */
const HARD_CONSONANTS = "fstkçşhp";

/** Kısaltmalar harf harf okunur: "SK" → "se-ka", ek "ka"ya göre gelir. */
const LETTER_NAMES: Record<string, string> = {
  b: "be", c: "ce", ç: "çe", d: "de", f: "fe", g: "ge", ğ: "ge", h: "he", j: "je",
  k: "ka", l: "le", m: "me", n: "ne", p: "pe", q: "kü", r: "re", s: "se", ş: "şe",
  t: "te", v: "ve", w: "ve", x: "iks", y: "ye", z: "ze",
};

function isVowel(char: string): boolean {
  return VOWELS.includes(char);
}

/** Ekin uyacağı "okunuş": kısaltmada son harfin adı, değilse kelimenin kendisi. */
function pronounce(rawWord: string): string {
  // Nokta gibi harf olmayan işaretler okunmaz: "S.K." → "SK" ("se-ka").
  const word = rawWord.replace(/[^\p{L}]/gu, "") || rawWord;
  const lower = word.toLocaleLowerCase("tr-TR");
  const isAbbreviation =
    word === word.toLocaleUpperCase("tr-TR") && word.length > 1 && ![...lower].some(isVowel);
  if (isAbbreviation) {
    const last = lower[lower.length - 1] ?? "";
    return LETTER_NAMES[last] ?? lower;
  }
  return lower;
}

/**
 * İsme hâl eki ekler.
 * Not: Birden çok kelimeli ve son kelimesi ı/i/u/ü ile biten adlar iyelik eki almış
 * tamlama sayılır ("Poyraz Gücü", "İdman Yurdu") ve "n" kaynaştırması alır: "Gücü'nü".
 */
export function withSuffix(name: string, grammaticalCase: GrammaticalCase): string {
  const trimmed = name.trim();
  const words = trimmed.split(/\s+/);
  const lastWord = words[words.length - 1] ?? "";
  const sound = pronounce(lastWord);
  const lastChar = sound[sound.length - 1] ?? "";

  const vowelsInWord = [...sound].filter(isVowel);
  // Ünlüsü olmayan ad (çok nadir): ince ünlü varsay.
  const lastVowel = vowelsInWord[vowelsInWord.length - 1] ?? "e";
  const back = BACK_VOWELS.includes(lastVowel);
  const rounded = ROUNDED_VOWELS.includes(lastVowel);
  const fourWay = back ? (rounded ? "u" : "ı") : rounded ? "ü" : "i";
  const twoWay = back ? "a" : "e";

  const endsWithVowel = isVowel(lastChar);
  const isCompound = words.length > 1 && endsWithVowel && HIGH_VOWELS.includes(lastChar) && sound === lastWord.toLocaleLowerCase("tr-TR");
  const buffer = endsWithVowel ? (isCompound ? "n" : "y") : "";
  const d = !endsWithVowel && HARD_CONSONANTS.includes(lastChar) ? "t" : "d";

  let suffix: string;
  switch (grammaticalCase) {
    case "genitive":
      suffix = `${endsWithVowel ? "n" : ""}${fourWay}n`;
      break;
    case "accusative":
      suffix = `${buffer}${fourWay}`;
      break;
    case "dative":
      suffix = `${buffer}${twoWay}`;
      break;
    case "locative":
      suffix = `${isCompound ? "n" : ""}${d}${twoWay}`;
      break;
    case "ablative":
      suffix = `${isCompound ? "n" : ""}${d}${twoWay}n`;
      break;
  }
  return `${trimmed}'${suffix}`;
}
