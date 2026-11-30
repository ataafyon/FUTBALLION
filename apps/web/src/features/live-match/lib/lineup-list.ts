import type { MatchScript, Side } from "@futballion/match-script";
import type { LineupPlayer } from "../../live-match-data/lineups";

/**
 * "Dizilişler ve roller" listesi için bir takımın ilk 11'i ve oyuna sonradan girenler.
 * Oyuna giren yedek, çıkan oyuncunun yer bilgisini (slotRole) devraldığı için ayrıca ayrılır;
 * yoksa ilk 11 listesi 12 kişiye çıkar ve aynı rol iki kez görünür.
 */
export function lineupList(script: Pick<MatchScript, "players" | "actions">, side: Side) {
  const entered = new Map<string, number>();
  for (const action of script.actions) {
    if (action.kind === "substitution" && action.target && !entered.has(action.target)) {
      entered.set(action.target, action.minute);
    }
  }
  const players = script.players.filter((player): player is LineupPlayer =>
    player.side === side && "slotRole" in player);
  return {
    starters: players.filter(({ id }) => !entered.has(id)),
    substitutes: players.filter(({ id }) => entered.has(id))
      .map((player) => ({ player, minute: entered.get(player.id)! }))
      .sort((a, b) => a.minute - b.minute),
  };
}
