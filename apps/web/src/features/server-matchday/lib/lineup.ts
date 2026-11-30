import { bestSlotPlayer, isAvailable } from "@futballion/bot-manager";
import { FORMATION_SLOTS, type Player, type Tactic } from "@futballion/shared";
import { validateTactic } from "../../tactics/lib/lineup";

export function resolveMatchTactic(
  clubId: string,
  players: readonly Player[],
  tactic: Tactic | undefined,
): Tactic | undefined {
  const squad = players.filter((player) => player.clubId === clubId);
  if (!validateTactic(tactic, clubId, squad) ||
    tactic.startingEleven.length !== 11 || tactic.startingEleven.includes("")) return;

  const available = new Map(squad.filter(isAvailable).map((player) => [player.id, player]));
  let reserves = tactic.substitutes.flatMap((id) => {
    const player = available.get(id);
    return player ? [player] : [];
  });
  const startingEleven = tactic.startingEleven.map((id, index) => {
    if (available.has(id)) return id;
    // Yerin tamamı (rol + bölge): sol stoperin yerine sol taraftaki yedek daha uygundur (Z-7).
    const replacement = bestSlotPlayer(reserves, FORMATION_SLOTS[tactic.formation][index]!);
    if (replacement) reserves = reserves.filter((player) => player.id !== replacement.id);
    return replacement?.id;
  });
  if (!startingEleven.every((id) => id !== undefined)) return;

  const substitutes = reserves.map(({ id }) => id);
  const substitutionPlan = tactic.substitutionPlan?.filter(({ outgoingId, incomingId }) =>
    startingEleven.includes(outgoingId) && substitutes.includes(incomingId));
  return { ...tactic, startingEleven, substitutes, ...(substitutionPlan && { substitutionPlan }) };
}
