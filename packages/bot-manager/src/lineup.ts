import { ratingFromAttributes, type SimulationPlayer } from "@futballion/engine";
import {
  FORMATIONS, FORMATION_SLOTS, defaultRoleForPosition, roleFit, roleLine, ROLE_HOME_ZONE,
  type Formation, type Player, type Role, type Zone,
} from "@futballion/shared";

export function naturalRole(player: Player): Role {
  return player.role ?? defaultRoleForPosition(player.position);
}

export function canPlaySlot(player: Player, role: Role): boolean {
  return (naturalRole(player) === "GK") === (role === "GK");
}

export function isAvailable(player: Player): boolean {
  return !player.injury && player.suspensionMatches === 0;
}

type Slot = { role: Role; zone: Zone };

export function slotScore(player: Player, slot: Slot): number {
  return roleFit(naturalRole(player), slot) *
    ratingFromAttributes(player.position, player.attributes) * player.condition / 100;
}

export function bestSlotPlayer(players: readonly Player[], target: Slot | Role): Player | undefined {
  // Sadece rol gönderen çağrılar rolün ana bölgesini kullanır.
  const slot = typeof target === "string" ? { role: target, zone: ROLE_HOME_ZONE[target] } : target;
  return players.filter((player) => canPlaySlot(player, slot.role))
    .sort((a, b) => slotScore(b, slot) - slotScore(a, slot) ||
      a.shirtNumber - b.shirtNumber || a.id.localeCompare(b.id))[0];
}

export function arrangeSlots(players: readonly Player[], formation: Formation) {
  const remaining = new Map(players.filter(isAvailable).map((player) => [player.id, player]));
  return FORMATION_SLOTS[formation].map((slot) => {
    const player = bestSlotPlayer([...remaining.values()], slot);
    if (player) remaining.delete(player.id);
    return player;
  });
}

export function selectFormation(players: readonly Player[]) {
  const options = FORMATIONS.map((formation) => {
    const slots = arrangeSlots(players, formation);
    const score = slots.reduce((sum, player, index) =>
      sum + (player ? slotScore(player, FORMATION_SLOTS[formation][index]!) : 0), 0);
    return { formation, slots, score };
  });
  return options.reduce((best, option) => option.score > best.score ? option : best);
}

export function toSimulationLineup(slots: readonly (Player | undefined)[], formation: Formation): SimulationPlayer[] {
  // Motor saha bölgesini dizi sırasından bulur. Boş yerlerin sırasını koru.
  const lineup: SimulationPlayer[] = new Array(slots.length);
  slots.forEach((player, index) => {
    if (!player) return;
    lineup[index] = {
      id: player.id,
      name: player.firstName + " " + player.lastName,
      position: roleLine(FORMATION_SLOTS[formation][index]!.role),
      role: naturalRole(player),
      rating: ratingFromAttributes(player.position, player.attributes),
      condition: player.condition,
      age: player.age,
      attributes: player.attributes,
    };
  });
  return lineup;
}

export function chooseLineup(players: readonly Player[], formation: Formation): SimulationPlayer[] {
  const slots = arrangeSlots(players, formation);
  if (!slots[0]) throw new Error("İlk 11 için uygun bir kaleci gerekli.");
  if (slots.includes(undefined)) throw new Error("İlk 11 için en az 11 uygun oyuncu gerekli.");
  return toSimulationLineup(slots, formation);
}
