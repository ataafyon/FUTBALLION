import { ratingFromAttributes, TACTIC_EFFECTS, type MatchSide } from "@futballion/engine";
import { POSITIONS, type MatchPlayer, type Player, type Tactic } from "@futballion/shared";

export function buildMatchTeam(
  club: { id: string; name: string },
  players: readonly Player[],
  tactic?: Tactic,
): MatchSide {
  const selectedTactic = tactic?.clubId === club.id ? tactic : undefined;
  const formation = selectedTactic?.formation ?? "4-4-2";
  const counts = { GK: 1, ...TACTIC_EFFECTS.formation[formation] };
  const positions = POSITIONS.flatMap((position) => Array.from({ length: counts[position] }, () => position));
  const available = players
    .filter((p) => p.clubId === club.id && !p.injury && p.suspensionMatches === 0)
    .map((p): MatchPlayer => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      position: p.position,
      rating: ratingFromAttributes(p.position, p.attributes),
    }))
    .sort((a, b) => b.rating - a.rating);
  const remaining = new Map(available.map((player) => [player.id, player]));

  function take(player?: MatchPlayer) {
    if (player) remaining.delete(player.id);
    return player;
  }

  const starters = positions.map((_, index) => take(remaining.get(selectedTactic?.startingEleven[index] ?? "")));
  // Önce doğal mevkideki boşlukları doldur, sonra kalan oyuncularla tamamla.
  const natural = positions.map((position, index) =>
    starters[index] ?? take([...remaining.values()].find((player) => player.position === position)),
  );
  const lineup = positions.flatMap((position, index) => {
    const player = natural[index] ?? take(remaining.values().next().value);
    return player ? [{ ...player, position }] : [];
  });
  return { team: { id: club.id, name: club.name, lineup }, formation, instructions: selectedTactic?.instructions };
}
