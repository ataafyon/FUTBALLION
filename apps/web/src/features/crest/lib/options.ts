import type { CrestPattern, CrestShape, CrestSymbol, DesignedCrest } from "@futballion/shared";

// Record kullanımı, shared'a yeni bir seçenek eklenirse burada etiketi unutulmasın diye:
// eksik anahtar olursa TypeScript hata verir.

export const SHAPE_LABELS: Record<CrestShape, string> = {
  shield: "Kalkan",
  classic: "Klasik",
  round: "Yuvarlak",
  diamond: "Elmas",
  hexagon: "Altıgen",
};

export const PATTERN_LABELS: Record<CrestPattern, string> = {
  solid: "Düz",
  stripes: "Dikey şerit",
  hoops: "Yatay şerit",
  diagonal: "Çapraz",
  halves: "İki yarım",
  chevron: "Ok",
};

export const SYMBOL_LABELS: Record<CrestSymbol, string> = {
  none: "Yok",
  lion: "Aslan",
  eagle: "Kartal",
  wolf: "Kurt",
  bull: "Boğa",
  star: "Yıldız",
  crown: "Taç",
  ball: "Top",
  anchor: "Çapa",
  lightning: "Şimşek",
};

export const CREST_SHAPES = Object.keys(SHAPE_LABELS) as CrestShape[];
export const CREST_PATTERNS = Object.keys(PATTERN_LABELS) as CrestPattern[];
export const CREST_SYMBOLS = Object.keys(SYMBOL_LABELS) as CrestSymbol[];

export const CREST_COLORS = [
  "#0b3d2e", "#1f7a4e", "#a6ff4d", "#d4af37", "#c9d1d9", "#ffffff",
  "#0e0f14", "#b91c1c", "#f97316", "#facc15", "#1d4ed8", "#38bdf8",
  "#7c3aed", "#db2777", "#78350f", "#475569",
] as const;

/** Renk düğmelerinin ekran okuyucuda okunan Türkçe adları. */
export const COLOR_LABELS: Record<(typeof CREST_COLORS)[number], string> = {
  "#0b3d2e": "Koyu yeşil",
  "#1f7a4e": "Yeşil",
  "#a6ff4d": "Neon yeşil",
  "#d4af37": "Altın",
  "#c9d1d9": "Gümüş",
  "#ffffff": "Beyaz",
  "#0e0f14": "Siyah",
  "#b91c1c": "Kırmızı",
  "#f97316": "Turuncu",
  "#facc15": "Sarı",
  "#1d4ed8": "Mavi",
  "#38bdf8": "Açık mavi",
  "#7c3aed": "Mor",
  "#db2777": "Pembe",
  "#78350f": "Kahverengi",
  "#475569": "Gri",
};

export const DEFAULT_CREST: DesignedCrest = {
  type: "designed",
  shape: "shield",
  pattern: "solid",
  symbol: "lion",
  primaryColor: "#0b3d2e",
  secondaryColor: "#1f7a4e",
  accentColor: "#a6ff4d",
  text: "",
};

function pick<T>(list: readonly T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)] as T;
}

/** Rastgele ama her zaman okunur bir arma: üç renk birbirinden farklı. */
export function randomCrest(rng: () => number, text: string): DesignedCrest {
  const primaryColor = pick(CREST_COLORS, rng);
  let secondaryColor = pick(CREST_COLORS, rng);
  while (secondaryColor === primaryColor) secondaryColor = pick(CREST_COLORS, rng);
  let accentColor = pick(CREST_COLORS, rng);
  while (accentColor === primaryColor || accentColor === secondaryColor) accentColor = pick(CREST_COLORS, rng);
  return {
    type: "designed",
    shape: pick(CREST_SHAPES, rng),
    pattern: pick(CREST_PATTERNS, rng),
    symbol: pick(CREST_SYMBOLS.filter((s) => s !== "none"), rng),
    primaryColor,
    secondaryColor,
    accentColor,
    text,
  };
}
