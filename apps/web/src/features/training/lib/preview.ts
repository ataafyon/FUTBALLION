// Antrenman önizlemesi (saf, testli). Kurallar @futballion/training içinde.
import { applyTraining, type TrainingIntensity } from "@futballion/training";
import { ATTRIBUTE_GROUPS, type AttributeGroup, type Player, type PlayerAttributes } from "@futballion/shared";

export interface TrainingSettings {
  intensity: TrainingIntensity;
  focus: AttributeGroup;
}

export const DEFAULT_SETTINGS: TrainingSettings = { intensity: "medium", focus: "attack" };
/** Önizleme kaç antrenman sonrasını gösterir. */
export const PREVIEW_SESSIONS = 10;
/** Tesis verisi bağlanana kadar antrenman sahası 1. seviye. */
export const TRAINING_GROUND_LEVEL = 1;

export const INTENSITIES: { id: TrainingIntensity; label: string; description: string }[] = [
  { id: "low", label: "Düşük", description: "Yavaş gelişim, ama kondisyon az düşer ve sakatlık riski düşük." },
  { id: "medium", label: "Orta", description: "Dengeli: normal gelişim, orta kondisyon kaybı ve risk." },
  { id: "high", label: "Yüksek", description: "Daha hızlı gelişim, ama kondisyon düşer ve sakatlık riski artar." },
];

export const FOCUS_DESCRIPTIONS: Record<AttributeGroup, string> = {
  attack: "Bitiricilik, şut, pas, dribbling ve orta daha hızlı gelişir.",
  defense: "Top kapma, markaj ve kafa vuruşu daha hızlı gelişir.",
  physical: "Hız, güç ve dayanıklılık daha hızlı gelişir.",
  mental: "Pozisyon alma, karar verme ve liderlik daha hızlı gelişir.",
  goalkeeping: "Refleks, elle oyun ve kaleci pozisyonu daha hızlı gelişir.",
};

export const FOCUSES = Object.keys(ATTRIBUTE_GROUPS) as AttributeGroup[];

export interface PlayerPreview {
  playerId: string;
  /** Tüm özelliklerin ortalama değişimi (10 antrenman). */
  overallChange: number;
  /** Odak grubunun ortalama değişimi (10 antrenman). */
  focusChange: number;
  /** Bir antrenman sonrası kondisyon. */
  conditionAfter: number;
  /** Bir antrenmandaki sakatlık riski (0–1). */
  injuryRisk: number;
}

function average(attributes: PlayerAttributes, keys: readonly (keyof PlayerAttributes)[]): number {
  return keys.reduce((sum, k) => sum + attributes[k], 0) / keys.length;
}

const ALL_KEYS = Object.values(ATTRIBUTE_GROUPS).flatMap((g) => g.attributes);

/**
 * 10 antrenman sonrası tahmin. Antrenmanlar arasında kondisyonun toparlandığı varsayılır
 * (toparlanma kuralı henüz yok); bu yüzden kondisyon ve risk tek antrenman içindir.
 * Seed oyuncu sırasından türetilir: aynı kadro aynı önizlemeyi verir.
 */
export function previewPlayer(
  player: Readonly<Pick<Player, "id" | "age" | "attributes" | "condition">>,
  settings: TrainingSettings,
  seedBase = 1,
  sessions = PREVIEW_SESSIONS,
): PlayerPreview {
  let attributes = { ...player.attributes };
  let first: { condition: number; injuryRisk: number } | null = null;
  for (let s = 0; s < sessions; s++) {
    const result = applyTraining(
      { age: player.age, attributes, condition: player.condition },
      {
        intensity: settings.intensity,
        focus: settings.focus,
        trainingGroundLevel: TRAINING_GROUND_LEVEL,
        minutesPlayed: 0,
        seed: seedBase * 1000 + s + 1,
      },
    );
    attributes = result.attributes;
    first ??= { condition: result.condition, injuryRisk: result.injuryRisk };
  }
  const focusKeys = ATTRIBUTE_GROUPS[settings.focus].attributes;
  return {
    playerId: player.id,
    overallChange: average(attributes, ALL_KEYS) - average(player.attributes, ALL_KEYS),
    focusChange: average(attributes, focusKeys) - average(player.attributes, focusKeys),
    conditionAfter: first?.condition ?? player.condition,
    injuryRisk: first?.injuryRisk ?? 0,
  };
}

export function previewSquad(players: readonly Player[], settings: TrainingSettings): PlayerPreview[] {
  return players.map((p, i) => previewPlayer(p, settings, i + 1));
}

export type AgeBand = "young" | "adult" | "veteran";
export const AGE_BAND_LABELS: Record<AgeBand, string> = { young: "17–21 yaş", adult: "22–29 yaş", veteran: "30+ yaş" };

export function ageBand(age: number): AgeBand {
  return age <= 21 ? "young" : age <= 29 ? "adult" : "veteran";
}

/** Yaş grubuna göre ortalama odak değişimi (genç/yaşlı farkını göstermek için). */
export function ageBandSummary(
  players: readonly Pick<Player, "id" | "age">[],
  previews: readonly PlayerPreview[],
): { band: AgeBand; count: number; focusChange: number }[] {
  const byId = new Map(previews.map((p) => [p.playerId, p]));
  return (["young", "adult", "veteran"] as const).flatMap((band) => {
    const inBand = players.filter((p) => ageBand(p.age) === band).map((p) => byId.get(p.id)).filter((p) => p !== undefined);
    if (inBand.length === 0) return [];
    return [{ band, count: inBand.length, focusChange: inBand.reduce((s, p) => s + p.focusChange, 0) / inBand.length }];
  });
}

/** "+1,4", "−0,3", "0,0" (Türkçe ondalık virgül, bir basamak). */
export function formatChange(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const text = Math.abs(rounded).toFixed(1).replace(".", ",");
  if (rounded > 0) return `+${text}`;
  if (rounded < 0) return `−${text}`;
  return text;
}

/** Tarayıcıdan okunan ayarı doğrular; bozuksa varsayılan. */
export function parseSettings(raw: string | null): TrainingSettings {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<TrainingSettings>) : null;
    const intensity = INTENSITIES.some((i) => i.id === value?.intensity) ? value!.intensity! : DEFAULT_SETTINGS.intensity;
    const focus = FOCUSES.includes(value?.focus as AttributeGroup) ? (value!.focus as AttributeGroup) : DEFAULT_SETTINGS.focus;
    return { intensity, focus };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
