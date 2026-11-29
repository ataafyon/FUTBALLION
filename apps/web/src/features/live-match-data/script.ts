import { buildScript, DEMO_SCRIPT } from "@futballion/match-script";
import type { ScriptPlayer, Side, TeamInfo } from "@futballion/match-script";
import type { MatchResult } from "@futballion/shared";
import type { Database } from "../../lib/supabase/database.types";

type PlayerRow = Pick<Database["public"]["Tables"]["players"]["Row"],
  "id" | "club_id" | "last_name" | "shirt_number" | "position">;

function scriptPlayers(result: MatchResult, rows: readonly PlayerRow[], side: Side): ScriptPlayer[] {
  const clubId = side === "home" ? result.homeTeamId : result.awayTeamId;
  const squad = rows.filter((row) => row.club_id === clubId);
  const involved = new Set(result.events.flatMap((event) =>
    event.teamId === clubId && event.playerId ? [event.playerId] : [],
  ));
  const ids = [...involved];
  const keepers = squad.filter((row) => row.position === "GK");
  if (keepers[0] && !keepers.some((keeper) => involved.has(keeper.id))) ids.push(keepers[0].id);
  for (const row of squad) {
    if (ids.length >= 11) break;
    if (!ids.includes(row.id)) ids.push(row.id);
  }

  const positions = DEMO_SCRIPT.players.filter((player) => player.side === side);
  return ids.map((id, index) => {
    const row = squad.find((candidate) => candidate.id === id);
    const slot = positions[index % positions.length]!;
    const roleSlots = positions.filter((position) => position.role === (row?.position ?? slot.role));
    const formationSlot = roleSlots[index % roleSlots.length] ?? slot;
    return {
      id, side, role: formationSlot.role,
      name: row?.last_name ?? "Oyuncu",
      number: row?.shirt_number ?? index + 1,
      home: formationSlot.home,
    };
  });
}

/**
 * Canlı yayındaki ara hareketler (pas, top sürme) için görsel tohum. Maç motorunun gizli seed'i DEĞİLDİR;
 * maç kimliğinden türetilir, sonucu etkilemez (adil oyun: gerçek seed istemciye hiç gelmez).
 */
export function displaySeed(id: string): number {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash;
}

export function prepareMatchScript(
  id: string,
  seed: number,
  result: MatchResult | null,
  teams: Record<Side, TeamInfo>,
  players: readonly PlayerRow[],
) {
  if (!result || typeof buildScript !== "function") {
    return { script: { ...DEMO_SCRIPT, matchId: id, ...teams }, isDemo: true };
  }

  const lineup = [...scriptPlayers(result, players, "home"), ...scriptPlayers(result, players, "away")];
  return { script: buildScript(result, teams, lineup, seed, { matchId: id }), isDemo: false };
}
