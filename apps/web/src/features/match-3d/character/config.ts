// CharacterConfiguration: her karakter tek bir yapılandırma nesnesinden üretilir (docs/KARAKTER.md §5, §12).
// Belirlenimli: aynı kimlik + seed her zaman aynı karakteri verir. Math.random kullanılmaz.
// Adil oyun: görsel parametreler maç sonucunu etkilemez; maç motoru bu dosyayı kullanmaz.
import { createRng } from "@futballion/engine";
import { DEFAULT_KIT_DESIGN, type KitPattern } from "./kit";

export type CharacterRole =
  | "player" | "goalkeeper" | "captain" | "referee" | "assistantReferee" | "coach" | "substitute" | "training";

/** Gövde parametreleri: 1 = taban ölçü. Siluet korunsun diye aralık dar (±%6). */
export interface BodyParams {
  height: number;
  torsoWidth: number;
  weight: number;
  shoulderWidth: number;
  torsoLength: number;
  armLength: number;
  legLength: number;
  headSize: number;
  /** Gövde (vinil) rengi, "#rrggbb". */
  bodyColor: string;
}

/** Forma (K-2): iki renk, desen, numara rengi ve göğüs arması. */
export interface KitConfig {
  primary: string;
  secondary: string;
  /** Yoksa düz forma. */
  pattern?: KitPattern;
  /** Özel doku tohumu. */
  patternSeed?: number;
  /** Numara rengi; yoksa forma rengine göre okunur renk (kits → numberColor). */
  numberColor?: string;
  /** Göğüs rozeti renkleri; null ise arma basılmaz. */
  crest?: { primary: string; secondary: string } | null;
}

export interface CharacterConfiguration {
  id: string;
  seed: number;
  role: CharacterRole;
  body: BodyParams;
  kit: KitConfig;
  number?: number;
  clubId?: string;
}

export const BODY_RANGE = 0.06;
/** Mat kırık beyaz vinil (docs/KARAKTER.md §4). */
export const DEFAULT_BODY_COLOR = "#ece8df";
/** Referanstaki yeşil-siyah dikey çizgili FUTBALLION forması. */
export const DEFAULT_KIT: KitConfig = {
  primary: DEFAULT_KIT_DESIGN.primary, secondary: DEFAULT_KIT_DESIGN.secondary, pattern: DEFAULT_KIT_DESIGN.pattern,
};

export const NEUTRAL_BODY: BodyParams = {
  height: 1, torsoWidth: 1, weight: 1, shoulderWidth: 1, torsoLength: 1, armLength: 1, legLength: 1, headSize: 1,
  bodyColor: DEFAULT_BODY_COLOR,
};

const BODY_KEYS = ["height", "torsoWidth", "weight", "shoulderWidth", "torsoLength", "armLength", "legLength", "headSize"] as const;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Parametreyi güvenli aralığa sıkıştırır (bozuk girdi siluetı bozmasın). */
export function clampBody(body: Partial<BodyParams>): BodyParams {
  const result = { ...NEUTRAL_BODY, ...body };
  for (const key of BODY_KEYS) {
    const value = Number.isFinite(result[key]) ? result[key] : 1;
    result[key] = Math.min(1 + BODY_RANGE, Math.max(1 - BODY_RANGE, value));
  }
  if (!/^#[0-9a-f]{6}$/i.test(result.bodyColor)) result.bodyColor = DEFAULT_BODY_COLOR;
  return result;
}

/** Oyuncu kimliği ve seed'den belirlenimli gövde parametreleri. */
export function bodyFor(id: string, seed = 0): BodyParams {
  const rng = createRng(hash(id) ^ (seed >>> 0));
  const body = { ...NEUTRAL_BODY };
  for (const key of BODY_KEYS) body[key] = 1 + (rng() * 2 - 1) * BODY_RANGE;
  return clampBody(body);
}

export function characterConfigFor(
  player: { id: string; number?: number; clubId?: string; role?: CharacterRole; kit?: KitConfig },
  seed = 0,
): CharacterConfiguration {
  return {
    id: player.id,
    seed,
    role: player.role ?? "player",
    body: bodyFor(player.id, seed),
    kit: player.kit ?? DEFAULT_KIT,
    number: player.number,
    clubId: player.clubId,
  };
}
