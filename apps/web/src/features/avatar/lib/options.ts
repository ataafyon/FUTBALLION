// Avatar seçenekleri. Sayılar team-builder/lib/quick-fill.ts → APPEARANCE_OPTIONS ile aynı olmalı
// (ten 6, saç modeli 8, saç rengi 6, yüz 6). Ayakkabı yeni seçenek: 6.
// Not: Bu renkler oyuncunun görünüşüdür (logo renkleri gibi içerik); arayüz renkleri BRAND.md'den gelir.

export interface Choice<T = string> {
  label: string;
  value: T;
}

export const SKIN_TONES: Choice[] = [
  { label: "Çok açık", value: "#f6d7c3" },
  { label: "Açık", value: "#eac0a0" },
  { label: "Buğday", value: "#d9a07a" },
  { label: "Esmer", value: "#b97a55" },
  { label: "Koyu", value: "#8d5a3b" },
  { label: "Çok koyu", value: "#5e3a24" },
];

export const HAIR_COLORS: Choice[] = [
  { label: "Siyah", value: "#1c1714" },
  { label: "Kahverengi", value: "#4a2f1f" },
  { label: "Kestane", value: "#8a5a2b" },
  { label: "Sarı", value: "#d1a55a" },
  { label: "Kızıl", value: "#b5482a" },
  { label: "Gri", value: "#c9ccd1" },
];

export const HAIR_STYLES = ["Kel", "Kısa", "Kirpi", "Dalgalı", "Uzun", "Afro", "İbik", "Topuz"] as const;
export const FACES = ["Sakin", "Gülen", "Kararlı", "Şaşkın", "Göz kırpan", "Sakallı"] as const;

export const SHOES: Choice[] = [
  { label: "Siyah", value: "#1a1b22" },
  { label: "Beyaz", value: "#f4f5f7" },
  { label: "Neon", value: "#b8ff3d" },
  { label: "Turuncu", value: "#ff7a1a" },
  { label: "Mavi", value: "#2b6cff" },
  { label: "Pembe", value: "#ff4fa8" },
];

/** Gözler, kaşlar ve ağız için koyu renk. */
export const FEATURE_COLOR = "#1c1714";

/** Diziden güvenli seçim: sayı aralık dışındaysa döngüye sokar (bozuk kayıt çizimi bozmasın). */
export function pickOption<T>(list: readonly T[], index: number): T {
  const i = Number.isInteger(index) ? ((index % list.length) + list.length) % list.length : 0;
  return list[i] as T;
}
