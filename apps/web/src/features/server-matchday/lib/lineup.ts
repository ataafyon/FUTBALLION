import { bestSlotPlayer, isAvailable } from "@futballion/bot-manager";
import { FORMATION_SLOTS, type Player, type Tactic } from "@futballion/shared";
import { reconcileSubstitutionPlan, validateTactic } from "../../tactics/lib/lineup";

export function resolveMatchTactic(
  clubId: string,
  players: readonly Player[],
  tactic: Tactic | undefined,
  trainingAbsences: ReadonlySet<string> = new Set(),
  soldPlayerIds: ReadonlySet<string> = new Set(),
) {
  const squad = players.filter((player) => player.clubId === clubId);
  if (!tactic || !Array.isArray(tactic.startingEleven) ||
    !Array.isArray(tactic.substitutes) || tactic.startingEleven.includes("")) return;
  const hasSoldStarter = tactic.startingEleven.some((id) => soldPlayerIds.has(id));
  if (soldPlayerIds.size) {
    tactic = reconcileSubstitutionPlan({
      ...tactic,
      startingEleven: tactic.startingEleven.map((id) => soldPlayerIds.has(id) ? "" : id),
      substitutes: tactic.substitutes.filter((id) => !soldPlayerIds.has(id)),
    });
  }
  if (!validateTactic(tactic, clubId, squad)) return;

  const available = new Map(squad.filter((player) => isAvailable(player) && !trainingAbsences.has(player.id))
    .map((player) => [player.id, player]));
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
  if (startingEleven.includes(undefined) && !hasSoldStarter &&
    ![...tactic.startingEleven, ...tactic.substitutes].some((id) => trainingAbsences.has(id))) return;

  const substitutes = reserves.map(({ id }) => id);
  const substitutionPlan = tactic.substitutionPlan?.filter(({ outgoingId, incomingId }) =>
    startingEleven.includes(outgoingId) && substitutes.includes(incomingId));
  return { ...tactic, startingEleven, substitutes, ...(substitutionPlan && { substitutionPlan }) };
}
