import type { Player, Tactic } from "@futballion/shared";
import { validateTactic } from "../../tactics/lib/lineup";

export function isAvailable(player: Player): boolean {
  return !player.injury && player.suspensionMatches === 0;
}

export function resolveMatchTactic(
  clubId: string,
  players: readonly Player[],
  tactic: Tactic | undefined,
): Tactic | undefined {
  const squad = players.filter((player) => player.clubId === clubId);
  if (!validateTactic(tactic, clubId, squad) ||
    tactic.startingEleven.length !== 11 || tactic.startingEleven.includes("")) return;

  const available = new Set(squad.filter(isAvailable).map(({ id }) => id));
  const reserves = tactic.substitutes.filter((id) => available.has(id));
  const startingEleven = tactic.startingEleven.map((id) => available.has(id) ? id : reserves.shift());
  if (!startingEleven.every((id) => id !== undefined)) return;

  return { ...tactic, startingEleven, substitutes: reserves };
}
