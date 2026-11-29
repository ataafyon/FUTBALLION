import {
  ATTRIBUTE_GROUPS, DEFAULT_TEAM_INSTRUCTIONS, LEGACY_FORMATIONS,
  type Formation, type Player, type Position, type Tactic,
} from "@futballion/shared";
import { instructionKeys, isInstructionValue } from "./instructions";

export const MAX_SUBSTITUTES = 7;

export function getSlots(formation: Formation) {
  const rows = [1, ...formation.split("-").map(Number)];
  return rows.flatMap((count, row) => {
    const position: Position = row === 0 ? "GK" : row === 1 ? "DF" :
      row === rows.length - 1 ? "FW" : "MF";
    return Array.from({ length: count }, (_, column) => ({
      position, x: (column + 0.5) * 100 / count, y: 88 - row * 76 / (rows.length - 1),
    }));
  });
}

export function createTactic(clubId: string): Tactic {
  const formation = LEGACY_FORMATIONS[0];
  return {
    clubId, formation, startingEleven: getSlots(formation).map(() => ""),
    substitutes: [], instructions: { ...DEFAULT_TEAM_INSTRUCTIONS },
  };
}

export function validateTactic(value: unknown, clubId: string, players: readonly Player[]): value is Tactic {
  if (!value || typeof value !== "object") return false;
  const { clubId: savedId, formation, startingEleven, substitutes, instructions } = value as Partial<Tactic>;
  if (savedId !== clubId || !formation || !LEGACY_FORMATIONS.some((supported) => supported === formation) ||
    !Array.isArray(startingEleven) || startingEleven.length !== getSlots(formation).length ||
    !Array.isArray(substitutes) || substitutes.length > MAX_SUBSTITUTES ||
    !instructions || !instructionKeys.every((key) => isInstructionValue(key, instructions[key]))) return false;

  const ids = [...startingEleven.filter((id) => id !== ""), ...substitutes];
  return new Set(ids).size === ids.length && ids.every((id) => players.some((player) => player.id === id));
}

export function assignStarter(tactic: Tactic, slot: number, playerId: string): Tactic {
  const previous = tactic.startingEleven[slot];
  if (previous === undefined || previous === playerId) return tactic;
  const startingEleven = tactic.startingEleven.map((id, index) =>
    index === slot ? playerId : playerId && id === playerId ? previous : id);
  return { ...tactic, startingEleven, substitutes: tactic.substitutes.filter((id) => id !== playerId) };
}

export function toggleSubstitute(tactic: Tactic, playerId: string): Tactic {
  if (tactic.substitutes.includes(playerId)) {
    return { ...tactic, substitutes: tactic.substitutes.filter((id) => id !== playerId) };
  }
  if (!playerId || tactic.substitutes.length >= MAX_SUBSTITUTES || tactic.startingEleven.includes(playerId)) return tactic;
  return { ...tactic, substitutes: [...tactic.substitutes, playerId] };
}

const groups = { GK: "goalkeeping", DF: "defense", MF: "mental", FW: "attack" } as const;

function score(player: Player, position: Position) {
  const keys = ATTRIBUTE_GROUPS[groups[position]].attributes;
  return keys.reduce((total, key) => total + player.attributes[key], 0) / keys.length * player.condition;
}

function arrange(formation: Formation, players: readonly Player[]) {
  const slots = getSlots(formation);
  const remaining = [...players];
  function pick(position: Position, exact: boolean) {
    const best = remaining.filter((p) => !exact || p.position === position)
      .sort((a, b) => score(b, position) - score(a, position) || a.shirtNumber - b.shirtNumber)[0];
    return best ? remaining.splice(remaining.indexOf(best), 1)[0].id : "";
  }
  const starters = slots.map(({ position }) => pick(position, true));
  return starters.map((id, index) => id || pick(slots[index].position, false));
}

export function changeFormation(tactic: Tactic, formation: Formation, players: readonly Player[]): Tactic {
  return { ...tactic, formation,
    startingEleven: arrange(formation, players.filter((p) => tactic.startingEleven.includes(p.id))) };
}

export function autoLineup(tactic: Tactic, players: readonly Player[]): Tactic {
  const startingEleven = arrange(tactic.formation, players.filter((p) => !p.injury?.matchesRemaining && !p.suspensionMatches));
  return { ...tactic, startingEleven, substitutes: tactic.substitutes.filter((id) => !startingEleven.includes(id)) };
}
