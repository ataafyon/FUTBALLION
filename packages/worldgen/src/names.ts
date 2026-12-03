// Kurgusal bot kulüp ve oyuncu isimleri (GAME_DESIGN §1, §4).
// Gerçek profesyonel kulüp adları ve şehir adları kullanılmaz.

export const CLUB_NAME_BLOCKLIST = [
  "Galatasaray", "Fenerbahçe", "Beşiktaş", "Trabzonspor", "Bursaspor", "Başakşehir",
  "Göztepe", "Altay", "Kasımpaşa", "Sivasspor", "Konyaspor", "Kayserispor",
  "Antalyaspor", "Alanyaspor", "Rizespor", "Samsunspor", "Eyüpspor", "Hatayspor",
  "Gaziantep", "Ankaragücü", "Kocaelispor", "Sakaryaspor", "Eskişehirspor",
  "Denizlispor", "Bodrumspor", "İstanbulspor", "Pendikspor", "Karagümrük",
  "Adana Demirspor", "Manisa",
] as const;

/**
 * Kulüp adının ilk kelimesi. Kelimeler bitene kadar her kelime bir kez kullanılır; alt ligler eklenip
 * kelimeler biterse aynı kelime farklı bir ekle yeniden kullanılır.
 * Kısa ad, adın ilk 3 harfidir; bu yüzden hiçbir iki kelime aynı 3 harfle başlamaz.
 */
export const CLUB_WORDS = [
  "Poyraz", "Lodos", "Meltem", "Çınar", "Şimşek", "Atmaca", "Yıldırım", "Toros",
  "Fırtına", "Ilgaz", "Kuzey", "Pusula", "Demirkaya", "Bulut", "Dalga", "Doruk",
  "Gökkuşağı", "Ayışığı", "Kıvılcım", "Korkut", "Meşe", "Mızrak", "Ocak", "Örs",
  "Parıltı", "Sancak", "Şafak", "Taşkale", "Tunç", "Ufuk", "Yakamoz", "Yelken",
  "Zümrüt", "Çakmak", "Akıncı", "Alaca", "Anka", "Bozkır", "Çağlayan", "Deniz Feneri",
  "Gümüşsu", "Kalkan", "Karayel", "Kuşluk", "Mavi Dalga", "Pınar", "Sarıçam", "Tayfun",
  "Volkan", "Yamaç", "Yörük", "Zirve", "Akdoğan", "Rüzgargülü", "Çelikyurt",
  "Gündoğdu", "Kayalar", "Sisli Vadi", "Yalçınkaya", "Yeşilvadi",
] as const;

export const CLUB_SUFFIXES = ["spor", " SK", " FK", " Gücü", " İdman Yurdu", " Gençlik"] as const;

/** Kulüp adı sınırı (veritabanı ve kadro kurma kuralıyla aynı). */
const CLUB_NAME_MAX_LENGTH = 24;

function normalize(name: string): string {
  return name.normalize("NFC").trim().toLocaleUpperCase("tr-TR");
}

const BLOCKED = CLUB_NAME_BLOCKLIST.map(normalize);

function isBlocked(name: string): boolean {
  const n = normalize(name);
  return BLOCKED.some((blocked) => n.includes(blocked));
}

/** En uzun eşleşen kelime: "Mavi Dalga Gücü" → "Mavi Dalga", "Dalga" değil. */
const WORDS_LONGEST_FIRST = [...CLUB_WORDS].sort((a, b) => b.length - a.length);

function wordOf(name: string): string | undefined {
  const n = normalize(name);
  return WORDS_LONGEST_FIRST.find((w) => n.startsWith(normalize(w)));
}

/** Çok kelimeli adlara "spor" yapıştırmak garip durur ("Mavi Dalgaspor"); ad 24 karakteri aşmamalı. */
function suffixesFor(word: string) {
  return CLUB_SUFFIXES.filter((s) =>
    !(word.includes(" ") && s === "spor") && [...(word + s)].length <= CLUB_NAME_MAX_LENGTH);
}

/** Kullanılmamış bir kelime + rastgele ek: "Poyraz Gücü", "Lodosspor"… */
export function pickClubName(rng: () => number, usedNames: Iterable<string>): string {
  const usedWords = new Set<string>();
  const usedFull = new Set<string>();
  for (const name of usedNames) {
    usedFull.add(normalize(name));
    const word = wordOf(name);
    if (word) usedWords.add(word);
  }
  const words = CLUB_WORDS.filter((w) => !usedWords.has(w));

  let name: string;
  if (words.length > 0) {
    const word = words[Math.floor(rng() * words.length)]!;
    const suffixes = suffixesFor(word);
    name = word + suffixes[Math.floor(rng() * suffixes.length)]!;
  } else {
    // Kelimeler bitti (4. ligden sonrası): kelime + ek birleşimi daha önce kullanılmamış olmalı.
    const free = CLUB_WORDS.flatMap((word) => suffixesFor(word).map((suffix) => word + suffix))
      .filter((candidate) => !usedFull.has(normalize(candidate)));
    if (free.length === 0) throw new Error("Kullanılmamış bot kulüp adı kalmadı.");
    name = free[Math.floor(rng() * free.length)]!;
  }
  if (isBlocked(name)) throw new Error(`Yasaklı kulüp adı üretildi: ${name}`);
  return name;
}

const FIRST_NAMES = [
  "Alper", "Aras", "Ayaz", "Barış", "Bora", "Çağrı", "Deniz", "Efe", "Emir", "Eren",
  "Gökay", "Kaan", "Mert", "Ozan", "Yiğit", "Arda", "Batu", "Berk", "Can", "Doruk",
  "Ege", "Emre", "Furkan", "Hakan", "İlker", "Kerem", "Koray", "Onur", "Ömer", "Sarp",
  "Selim", "Taha", "Tolga", "Tuna", "Umut", "Utku", "Volkan", "Yağız", "Yusuf", "Alp",
];

const LAST_NAMES = [
  "Akın", "Aksoy", "Altun", "Arslan", "Aydın", "Bulut", "Çelik", "Demir", "Doğan", "Erdem",
  "Güneş", "Işık", "Kaya", "Keskin", "Koç", "Korkmaz", "Kurt", "Özdemir", "Öztürk", "Polat",
  "Sarı", "Şahin", "Tekin", "Toprak", "Turan", "Uçar", "Ünal", "Yalçın", "Yıldız", "Yılmaz",
  "Yurt", "Zengin", "Tan", "Kılıç", "Duman", "Ateş", "Bozkurt", "Çakır", "Erol", "Karaca",
];

export function createPlayerNames() {
  return FIRST_NAMES.flatMap((firstName) => LAST_NAMES.map((lastName) => ({ firstName, lastName })));
}
