import { ratingFromAttributes, type SimulationPlayer } from "@futballion/engine";
import {
  FORMATIONS, FORMATION_SLOTS, defaultRoleForPosition, roleFit, roleLine,
  type Formation, type Player, type Role,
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

export function slotScore(player: Player, role: Role): number {
  return roleFit(naturalRole(player), role) *
    ratingFromAttributes(player.position, player.attributes) * player.condition / 100;
}

export function bestSlotPlayer(players: readonly Player[], role: Role): Player | undefined {
  return players.filter((player) => canPlaySlot(player, role))
    .sort((a, b) => slotScore(b, role) - slotScore(a, role) ||
      a.shirtNumber - b.shirtNumber || a.id.localeCompare(b.id))[0];
}

export function arrangeSlots(players: readonly Player[], formation: Formation) {
  const remaining = new Map(players.filter(isAvailable).map((player) => [player.id, player]));
  return FORMATION_SLOTS[formation].map(({ role }) => {
    const player = bestSlotPlayer([...remaining.values()], role);
    if (player) remaining.delete(player.id);
    return player;
  });
}

export function selectFormation(players: readonly Player[]) {
  const options = FORMATIONS.map((formation) => {
    const slots = arrangeSlots(players, formation);
    const score = slots.reduce((sum, player, index) =>
      sum + (player ? slotScore(player, FORMATION_SLOTS[formation][index]!.role) : 0), 0);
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
