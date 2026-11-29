import { arrangeSlots, canPlaySlot, isAvailable } from "@futballion/bot-manager";
import {
  DEFAULT_TEAM_INSTRUCTIONS, FORMATIONS, FORMATION_SLOTS, PITCH_BANDS, PITCH_LANES,
  roleLine, zoneDistance, type Formation, type Player, type Tactic, type Zone,
} from "@futballion/shared";
import { instructionKeys, isInstructionValue } from "./instructions";

export const MAX_SUBSTITUTES = 7;

export function getSlots(formation: Formation) {
  return FORMATION_SLOTS[formation].map(({ role, zone }) => ({
    role, zone, position: roleLine(role),
    x: (zone.lane + 0.5) * 100 / PITCH_LANES,
    y: (PITCH_BANDS - zone.band - 0.5) * 100 / PITCH_BANDS,
  }));
}

export function pitchCoverage(tactic: Tactic) {
  const occupied = FORMATION_SLOTS[tactic.formation].filter((_, index) => tactic.startingEleven[index]);
  const influence = [1, 0.5, 0.2];
  return Array.from({ length: PITCH_BANDS * PITCH_LANES }, (_, index) => {
    const zone = {
      band: (PITCH_BANDS - 1 - Math.floor(index / PITCH_LANES)) as Zone["band"],
      lane: (index % PITCH_LANES) as Zone["lane"],
    };
    const coverage = occupied.reduce((sum, slot) => sum + (influence[zoneDistance(slot.zone, zone)] ?? 0), 0);
    return { zone, coverage };
  });
}

export function createTactic(clubId: string): Tactic {
  const formation = FORMATIONS[0];
  return {
    clubId, formation, startingEleven: getSlots(formation).map(() => ""),
    substitutes: [], instructions: { ...DEFAULT_TEAM_INSTRUCTIONS },
  };
}

export function validateTactic(value: unknown, clubId: string, players: readonly Player[]): value is Tactic {
  if (!value || typeof value !== "object") return false;
  const { clubId: savedId, formation, startingEleven, substitutes, instructions } = value as Partial<Tactic>;
  if (savedId !== clubId || !formation || !FORMATIONS.some((supported) => supported === formation) ||
    !Array.isArray(startingEleven) || startingEleven.length !== getSlots(formation).length ||
    !Array.isArray(substitutes) || substitutes.length > MAX_SUBSTITUTES ||
    !instructions || !instructionKeys.every((key) => isInstructionValue(key, instructions[key]))) return false;

  const ids = [...startingEleven.filter((id) => id !== ""), ...substitutes];
  const squad = new Map(players.filter((player) => player.clubId === clubId).map((player) => [player.id, player]));
  return new Set(ids).size === ids.length && ids.every((id) => squad.has(id)) &&
    FORMATION_SLOTS[formation].every(({ role }, index) => {
      const id = startingEleven[index];
      const player = squad.get(id);
      return id === "" || (!!player && canPlaySlot(player, role));
    });
}

export function assignStarter(tactic: Tactic, slot: number, playerId: string, players: readonly Player[]): Tactic {
  const previous = tactic.startingEleven[slot];
  if (previous === undefined || previous === playerId) return tactic;
  const player = players.find((candidate) => candidate.id === playerId && candidate.clubId === tactic.clubId);
  if (playerId && (!player || !isAvailable(player) || !canPlaySlot(player, FORMATION_SLOTS[tactic.formation][slot]!.role))) {
    return tactic;
  }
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

function arrange(formation: Formation, clubId: string, players: readonly Player[]) {
  return arrangeSlots(players.filter((player) => player.clubId === clubId), formation)
    .map((player) => player?.id ?? "");
}

export function changeFormation(tactic: Tactic, formation: Formation, players: readonly Player[]): Tactic {
  return { ...tactic, formation,
    startingEleven: arrange(formation, tactic.clubId, players.filter((p) => tactic.startingEleven.includes(p.id))) };
}

export function autoLineup(tactic: Tactic, players: readonly Player[]): Tactic {
  const startingEleven = arrange(tactic.formation, tactic.clubId, players);
  return { ...tactic, startingEleven, substitutes: tactic.substitutes.filter((id) => !startingEleven.includes(id)) };
}
