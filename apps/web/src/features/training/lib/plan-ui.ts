import { ATTRIBUTE_GROUPS, ATTRIBUTE_LABELS, type AttributeGroup } from "@futballion/shared";
import type { TrainingIntensity } from "@futballion/training";
import type { Calendar } from "./calendar";

export type GroupId = "all" | "GK" | "DF" | "MF" | "FW" | "custom";

export const GROUPS: { id: GroupId; label: string; sentence: string }[] = [
  { id: "all", label: "Tüm takım", sentence: "tüm takım" },
  { id: "GK", label: "Kaleciler", sentence: "kaleciler" },
  { id: "DF", label: "Defans", sentence: "defans oyuncuları" },
  { id: "MF", label: "Orta saha", sentence: "orta saha oyuncuları" },
  { id: "FW", label: "Forvetler", sentence: "forvetler" },
  { id: "custom", label: "Seçili oyuncular", sentence: "seçili oyuncular" },
];

const INTENSITY_WORDS: Record<TrainingIntensity, string> = { low: "düşük", medium: "orta", high: "yüksek" };

/** Çalışma türünün geliştirdiği özellikler: "Bitiricilik, Şut gücü, …". */
export function focusAttributes(focus: AttributeGroup): string {
  return ATTRIBUTE_GROUPS[focus].attributes.map((key) => ATTRIBUTE_LABELS[key]).join(", ");
}

/** Gruptaki oyuncuların kimlikleri. "Tüm takım" için boş liste (sunucu tüm kadroyu alır). */
export function groupPlayerIds(players: Calendar["players"], group: GroupId, custom: readonly string[]): string[] {
  if (group === "all") return [];
  if (group === "custom") return [...custom];
  return players.filter(({ position }) => position === group).map(({ id }) => id);
}

/** Kayıtlı oyuncu listesinin hangi gruba denk geldiği. */
export function groupOf(players: Calendar["players"], ids: readonly string[]): GroupId {
  if (!ids.length) return "all";
  const chosen = [...ids].sort().join();
  for (const group of ["GK", "DF", "MF", "FW"] as const) {
    const members = groupPlayerIds(players, group, []);
    if (members.length && [...members].sort().join() === chosen) return group;
  }
  return "custom";
}

/** Planın tek cümlelik özeti. */
export function planSentence(day: string, group: GroupId, duration: number, intensity: TrainingIntensity, focus: AttributeGroup, count: number) {
  const who = group === "custom" ? `${count} oyuncu` : GROUPS.find(({ id }) => id === group)!.sentence;
  return { day, who, duration: `${duration} dakika ${INTENSITY_WORDS[intensity]}`, focus: ATTRIBUTE_GROUPS[focus].label.toLocaleLowerCase("tr") };
}
