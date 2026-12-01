import type { MatchEvent, Player, Team } from "@futballion/shared";

const MATCHDAY_BALANCE = {
  redCardMatches: 1,
  injuryMatches: 1,
  yellowCardLimit: 5,
} as const;

export function updateMatchSquad(players: readonly Player[], team: Team, events: readonly MatchEvent[], energy?: Record<string, number>, kickoff?: string): Player[] {
  const teamEvents = events.filter((event) => event.teamId === team.id);
  return players.map((player) => {
    const condition = energy?.[player.id] ?? player.condition;
    let injuryMatches = Math.max(0, (player.injury?.matchesRemaining ?? 0) - 1);
    let suspensionMatches = Math.max(0, player.suspensionMatches - 1);
    let yellowCards = player.yellowCards;
    for (const event of teamEvents) {
      if (event.playerId !== player.id) continue;
      if (event.type === "injury") injuryMatches = Math.max(injuryMatches, event.matchesOut ?? MATCHDAY_BALANCE.injuryMatches);
      if (event.type === "red") suspensionMatches = Math.max(suspensionMatches, event.matchesOut ?? MATCHDAY_BALANCE.redCardMatches);
      if (event.type === "yellow") {
        yellowCards++;
        if (yellowCards % MATCHDAY_BALANCE.yellowCardLimit === 0) suspensionMatches++;
      }
    }
    return { ...player, condition, ...(kickoff && { conditionUpdatedAt: kickoff }), injury: injuryMatches ? { matchesRemaining: injuryMatches } : null, suspensionMatches, yellowCards };
  });
}
