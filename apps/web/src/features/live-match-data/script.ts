import { buildScript, DEMO_SCRIPT, type Side, type TeamInfo } from "@futballion/match-script";
import { FORMATION_SLOTS, roleLine, type Formation, type MatchResult } from "@futballion/shared";
import type { Database } from "../../lib/supabase/database.types";
import { placeAttacks } from "./attack-paths";
import { DEFAULT_FORMATION, placeDemoLineups, placeInSlot, type LineupPlayer, type ZonedScript } from "./lineups";

type PlayerRow = Pick<Database["public"]["Tables"]["players"]["Row"],
  "id" | "club_id" | "last_name" | "shirt_number" | "position">;

type SavedLineup = { formation: Formation; playerIds: readonly (string | null)[] };
type LiveResult = MatchResult & { lineups?: Partial<Record<Side, SavedLineup>> };

function scriptLineup(result: LiveResult, rows: readonly PlayerRow[], side: Side) {
  const clubId = side === "home" ? result.homeTeamId : result.awayTeamId;
  const squad = new Map(rows.filter((row) => row.club_id === clubId).map((row) => [row.id, row]));
  const involved = result.events.flatMap((event) =>
    event.teamId === clubId && event.playerId ? [event.playerId] : [],
  );
  const saved = result.lineups?.[side];
  const formation = saved?.formation ?? DEFAULT_FORMATION;
  const slots = FORMATION_SLOTS[formation];
  const used = new Set<string>();
  const players: LineupPlayer[] = [];

  function place(id: string, index: number) {
    const row = squad.get(id);
    used.add(id);
    players.push(placeInSlot({
      id, side, name: row?.last_name ?? "Oyuncu", number: row?.shirt_number ?? index + 1,
    }, formation, index));
  }

  if (saved) {
    slots.forEach((_, index) => {
      const id = saved.playerIds[index];
      if (id && !used.has(id)) place(id, index);
    });
  } else {
    const ids = [...new Set([...involved, ...squad.keys()])];
    const keeper = ids.find((id) => squad.get(id)?.position === "GK");
    const outfield = ids.filter((id) => squad.get(id)?.position !== "GK").slice(0, 10);
    if (keeper) place(keeper, 0);

    // Olaylarda adı geçenleri koru, bilinen mevkileri önce uygun yerlere yerleştir.
    const assignments = slots.slice(1).map(({ role }) => {
      const id = outfield.find((candidate) => !used.has(candidate) && squad.get(candidate)?.position === roleLine(role));
      if (id) used.add(id);
      return id;
    });
    const remaining = outfield.filter((id) => !used.has(id));
    assignments.forEach((assigned, index) => {
      const id = assigned ?? remaining.shift();
      if (id) place(id, index + 1);
    });
  }

  return { players, info: { formation, estimated: !saved } };
}

/** Görsel ara hareketlerin tohumu maç kimliğinden gelir. Motorun gizli tohumu sunucuda kalır. */
export function displaySeed(id: string): number {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash;
}

export function prepareMatchScript(
  id: string,
  seed: number,
  result: LiveResult | null,
  teams: Record<Side, TeamInfo>,
  players: readonly PlayerRow[],
): { script: ZonedScript; isDemo: boolean } {
  if (!result || typeof buildScript !== "function") {
    return { script: placeDemoLineups({ ...DEMO_SCRIPT, matchId: id, ...teams }), isDemo: true };
  }

  const home = scriptLineup(result, players, "home");
  const away = scriptLineup(result, players, "away");
  const events = result.events.map((event) =>
    event.type === "penalty_missed" ? { ...event, type: "chance" as const } : event);
  const script = buildScript({ ...result, events }, teams, [...home.players, ...away.players], seed, { matchId: id });
  return {
    script: { ...placeAttacks(script, result), lineups: { home: home.info, away: away.info } },
    isDemo: false,
  };
}
