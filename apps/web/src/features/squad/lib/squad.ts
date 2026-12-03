// Kadro ekranının saf yardımcıları: sıralama, filtreleme, özellik grup ortalamaları.

import {
  ATTRIBUTE_GROUPS,
  defaultRoleForPosition,
  ROLES,
  type AttributeGroup,
  type Player,
  type PlayerAttributes,
  type Role,
} from "@futballion/shared";

export type SortKey = "role" | "shirtNumber" | "name" | "age" | "condition";

export const SORT_LABELS: Record<SortKey, string> = {
  role: "Rol",
  shirtNumber: "Forma no",
  name: "İsim",
  age: "Yaş",
  condition: "Enerji",
};

type PlayerRole = Pick<Player, "position"> & Partial<Pick<Player, "role">>;

export function getPlayerRole(player: PlayerRole): Role {
  return player.role ?? defaultRoleForPosition(player.position);
}

export function countByRole(players: readonly { role: Role }[]): Record<Role, number> {
  const counts = Object.fromEntries(ROLES.map((role) => [role, 0])) as Record<Role, number>;
  for (const player of players) counts[player.role]++;
  return counts;
}

/** Oyuncu ayrıntı sayfasının adresi. */
export function playerPageHref(id: string): string {
  return `/oyuncu/${encodeURIComponent(id)}`;
}

export function fullName(p: Pick<Player, "firstName" | "lastName">): string {
  return `${p.firstName} ${p.lastName}`;
}

/** Yeni dizi döner; eşitlikte forma numarasına göre sıralar (sıra hep aynı kalsın). */
export function sortPlayers(players: readonly Player[], key: SortKey, descending = false): Player[] {
  const collator = new Intl.Collator("tr");
  const compare = (a: Player, b: Player): number => {
    switch (key) {
      case "role":
        return ROLES.indexOf(getPlayerRole(a)) - ROLES.indexOf(getPlayerRole(b));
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

export function filterByRole(players: readonly Player[], role: Role | "ALL"): Player[] {
  return role === "ALL" ? [...players] : players.filter((p) => getPlayerRole(p) === role);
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

const decimalFormat = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Ortalama yaşı Türkçe ondalık biçimde yazar: 24,5. */
export function formatAverageAge(value: number): string {
  return decimalFormat.format(value);
}

export function averageAge(players: readonly Player[]): number {
  if (players.length === 0) return 0;
  return Math.round((players.reduce((s, p) => s + p.age, 0) / players.length) * 10) / 10;
}
