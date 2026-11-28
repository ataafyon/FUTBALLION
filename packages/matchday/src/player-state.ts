import type { MatchEvent, Player, Team } from "@futballion/shared";

const MATCHDAY_BALANCE = {
  condition: { played: -8, rested: 4 },
  redCardMatches: 1,
  injuryMatches: 1,
  yellowCardLimit: 5,
} as const;

export function updateMatchSquad(players: readonly Player[], team: Team, events: readonly MatchEvent[]): Player[] {
  const played = new Set(team.lineup.map((player) => player.id));
  const teamEvents = events.filter((event) => event.teamId === team.id);
  return players.map((player) => {
    const change = played.has(player.id) ? MATCHDAY_BALANCE.condition.played : MATCHDAY_BALANCE.condition.rested;
    const condition = Math.max(0, Math.min(100, player.condition + change));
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
    return { ...player, condition, injury: injuryMatches ? { matchesRemaining: injuryMatches } : null, suspensionMatches, yellowCards };
  });
}
