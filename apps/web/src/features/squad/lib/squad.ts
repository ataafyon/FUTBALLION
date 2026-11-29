// Kadro ekranının saf yardımcıları: sıralama, filtreleme, özellik grup ortalamaları.

import {
  ATTRIBUTE_GROUPS,
  POSITIONS,
  type AttributeGroup,
  type Player,
  type PlayerAttributes,
  type Position,
} from "@futballion/shared";

export type SortKey = "position" | "shirtNumber" | "name" | "age" | "condition";

export const SORT_LABELS: Record<SortKey, string> = {
  position: "Mevki",
  shirtNumber: "Forma no",
  name: "İsim",
  age: "Yaş",
  condition: "Kondisyon",
};

const POSITION_ORDER: Record<Position, number> = Object.fromEntries(POSITIONS.map((p, i) => [p, i])) as Record<
  Position,
  number
>;

export function fullName(p: Pick<Player, "firstName" | "lastName">): string {
  return `${p.firstName} ${p.lastName}`;
}

/** Yeni dizi döner; eşitlikte forma numarasına göre sıralar (sıra hep aynı kalsın). */
export function sortPlayers(players: readonly Player[], key: SortKey, descending = false): Player[] {
  const collator = new Intl.Collator("tr");
  const compare = (a: Player, b: Player): number => {
    switch (key) {
      case "position":
        return POSITION_ORDER[a.position] - POSITION_ORDER[b.position];
      case "shirtNumber":
        return a.shirtNumber - b.shirtNumber;
      case "name":
        return collator.compare(fullName(a), fullName(b));
      case "age":
        return a.age - b.age;
      case "condition":
        return a.condition - b.condition;
    }
  };
  return [...players].sort((a, b) => (descending ? -compare(a, b) : compare(a, b)) || a.shirtNumber - b.shirtNumber);
}

export function filterByPosition(players: readonly Player[], position: Position | "ALL"): Player[] {
  return position === "ALL" ? [...players] : players.filter((p) => p.position === position);
}

/** Ekranda gösterilen özellik değeri. Antrenman özellikleri küsuratlı yapar; tam sayı gösterilir. */
export function shownAttribute(value: number): number {
  return Math.round(value);
}

/** Her özellik grubunun ortalaması (yuvarlanmış). Maç gücü değil, sadece özet. */
export function groupAverages(attributes: PlayerAttributes): Record<AttributeGroup, number> {
  const result = {} as Record<AttributeGroup, number>;
  for (const [group, { attributes: keys }] of Object.entries(ATTRIBUTE_GROUPS) as [
    AttributeGroup,
    (typeof ATTRIBUTE_GROUPS)[AttributeGroup],
  ][]) {
    result[group] = Math.round(keys.reduce((sum, k) => sum + attributes[k], 0) / keys.length);
  }
  return result;
}

export function averageAge(players: readonly Player[]): number {
  if (players.length === 0) return 0;
  return Math.round((players.reduce((s, p) => s + p.age, 0) / players.length) * 10) / 10;
}
