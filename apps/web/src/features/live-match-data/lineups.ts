import type { MatchScript, ScriptPlayer, Side } from "@futballion/match-script";
import { FORMATION_SLOTS, roleLine, type Formation, type Role } from "@futballion/shared";
import { zonePoint } from "../live-match/lib/zones";

export const DEFAULT_FORMATION: Formation = "4-4-2";

export type LineupPlayer = ScriptPlayer & { slotRole: Role };
export type Lineups = Record<Side, { formation: Formation; estimated: boolean }>;
export type ZonedScript = MatchScript & { lineups?: Lineups; extendedHighlights?: readonly number[] };

export function placeInSlot(player: Omit<ScriptPlayer, "role" | "home">, formation: Formation, index: number): LineupPlayer {
  const { role, zone } = FORMATION_SLOTS[formation][index];
  return { ...player, role: roleLine(role), slotRole: role, home: zonePoint(zone, player.side) };
}

export function placeDemoLineups(script: MatchScript): ZonedScript {
  const indexes = { home: 0, away: 0 };
  const lineup = { formation: DEFAULT_FORMATION, estimated: false };
  return {
    ...script,
    players: script.players.map((player) => placeInSlot(player, DEFAULT_FORMATION, indexes[player.side]++)),
    lineups: { home: lineup, away: lineup },
  };
}
