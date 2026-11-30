// FootballKitSystem (docs/KARAKTER.md §3): desenler, numara ve arma baskısı, roller ve ekipman.
// Dokular tarayıcı gerektirmeden piksel piksel üretilir (belirlenimli; aynı girdi = aynı pikseller).
// Forma figürün kendi yüzeyine bölge etiketleriyle boyanır; ayrı kumaş kabuğu yoktur, bu yüzden
// kıyafet gövdeyle aynı deri ağırlıklarını kullanır ve harekette gövdeden ayrılamaz / içine giremez.
import { createRng } from "@futballion/engine";
import type { CharacterRole } from "./config";

export const KIT_PATTERNS = ["solid", "vertical", "horizontal", "diagonal", "halves", "gradient", "custom"] as const;
export type KitPattern = (typeof KIT_PATTERNS)[number];

export const PATTERN_LABELS: Record<KitPattern, string> = {
  solid: "Düz",
  vertical: "Dikey çizgili",
  horizontal: "Yatay çizgili",
  diagonal: "Çapraz çizgili",
  halves: "Yarım-yarım",
  gradient: "Gradyan",
  custom: "Özel doku",
};

export interface KitDesign {
  pattern: KitPattern;
  /** Formanın birinci ve ikinci rengi. */
  primary: string;
  secondary: string;
  /** Özel doku için tohum. */
  seed?: number;
}

/** Referanstaki yeşil-siyah dikey çizgili FUTBALLION forması. */
export const DEFAULT_KIT_DESIGN: KitDesign = { pattern: "vertical", primary: "#1f7a4e", secondary: "#0e0f14" };

export const PATTERN_SIZE = 64;
export const PRINT_SIZE = 64;

export type Rgb = readonly [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1]!, 16) : 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Desen dokusu: PATTERN_SIZE × PATTERN_SIZE RGBA. Formanın gövdesine düzlemsel yansıtılır. */
export function patternPixels(design: KitDesign, size = PATTERN_SIZE): Uint8Array {
  const p = hexToRgb(design.primary);
  const s = hexToRgb(design.secondary);
  const out = new Uint8Array(size * size * 4);
  const band = size / 8;
  const rng = createRng(design.seed ?? 1);
  const cell = 4 + Math.floor(rng() * 4) * 2; // özel doku: tohuma göre karo boyu
  const offset = Math.floor(rng() * cell);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let t: number; // 0 = birinci renk, 1 = ikinci renk, ara = karışım
      switch (design.pattern) {
        case "vertical": t = Math.floor(x / band) % 2; break;
        case "horizontal": t = Math.floor(y / band) % 2; break;
        case "diagonal": t = Math.floor((x + y) / band) % 2; break;
        case "halves": t = x < size / 2 ? 0 : 1; break;
        case "gradient": t = y / (size - 1); break;
        case "custom": t = (Math.floor((x + offset) / cell) + Math.floor((y + offset) / cell)) % 2 === 0
          ? 0 : Math.abs(((x + y) % cell) - cell / 2) < 1 ? 1 : 0.35; break;
        default: t = 0;
      }
      const i = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round(p[c]! * (1 - t) + s[c]! * t);
      out[i + 3] = 255;
    }
  }
  return out;
}

// --- Numara: kodla çizilen 5×7 piksel yazı tipi (dışarıdan font yok) ---
const DIGITS: Record<string, readonly string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
};

function paint(out: Uint8Array, size: number, x: number, y: number, rgb: Rgb) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const i = (y * size + x) * 4;
  out[i] = rgb[0]; out[i + 1] = rgb[1]; out[i + 2] = rgb[2]; out[i + 3] = 255;
}

/** Numara dokusu: PRINT_SIZE kare, şeffaf zemin üstüne numara. Ön, arka ve şort aynı dokudan basılır. */
export function numberPixels(number: number | undefined, color: string, size = PRINT_SIZE): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  if (number === undefined || !Number.isInteger(number) || number < 0 || number > 99) return out;
  const text = String(number);
  const rgb = hexToRgb(color);
  const scale = Math.floor(size / 13); // iki rakam + boşluk sığsın
  const width = text.length * 5 * scale + (text.length - 1) * scale;
  const left = Math.floor((size - width) / 2);
  const top = Math.floor((size - 7 * scale) / 2);
  [...text].forEach((ch, k) => {
    const glyph = DIGITS[ch]!;
    const gx = left + k * 6 * scale;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row]![col] !== "1") continue;
        for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
          // Doku Y ekseni yukarı: satırları ters yaz.
          paint(out, size, gx + col * scale + dx, size - 1 - (top + row * scale + dy), rgb);
        }
      }
    }
  });
  return out;
}

/** Sade kulüp rozeti: kalkan biçimi, birinci renk zemin, ikinci renk çerçeve ve şerit. */
export function crestPixels(primary: string, secondary: string, size = PRINT_SIZE): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const fill = hexToRgb(primary);
  const edge = hexToRgb(secondary);
  for (let row = 0; row < size; row++) {
    const t = (row + 0.5) / size; // 0 = rozetin tepesi, 1 = ucu
    if (t < 0.06 || t > 0.97) continue;
    // Kalkan: üst yarısı düz, alt yarısı uca doğru daralır.
    const halfWidth = t < 0.5 ? 0.82 : 0.82 * (1 - (t - 0.5) / 0.47);
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1; // -1..1
      if (Math.abs(u) > halfWidth) continue;
      const border = Math.abs(u) > halfWidth - 0.16 || t < 0.16;
      const stripe = Math.abs(u) < 0.13;
      // Doku Y ekseni yukarı: satırı ters yaz.
      paint(out, size, x, size - 1 - row, border || stripe ? edge : fill);
    }
  }
  return out;
}

// --- Roller ve ekipman (docs/KARAKTER.md §6) ---
export type Equipment =
  | "shirt" | "shorts" | "socks" | "boots" | "gloves" | "armband" | "whistle" | "cards" | "flag"
  | "tracksuitTop" | "longSleeves" | "trousers" | "bib" | "trainingShirt";

const OUTFIT: Equipment[] = ["shirt", "shorts", "socks", "boots"];

export function roleEquipment(role: CharacterRole): Equipment[] {
  switch (role) {
    case "goalkeeper": return [...OUTFIT, "gloves"];
    case "captain": return [...OUTFIT, "armband"];
    case "referee": return [...OUTFIT, "whistle", "cards"];
    case "assistantReferee": return [...OUTFIT, "flag"];
    case "coach": return ["tracksuitTop", "longSleeves", "trousers", "boots"];
    case "substitute": return [...OUTFIT, "bib"];
    case "training": return ["trainingShirt", "shorts", "socks", "boots"];
    default: return OUTFIT;
  }
}

/** Forma numarası ve arma basılsın mı? Hakem, antrenman, yelek ve eşofmanda numara yok. */
export function hasShirtPrint(role: CharacterRole): boolean {
  return role === "player" || role === "goalkeeper" || role === "captain";
}
