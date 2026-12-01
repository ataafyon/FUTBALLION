import type { ActionKind, ScriptAction } from "@futballion/match-script";
import type { MatchEvent, MatchResult } from "@futballion/shared";
import { displaySeed, prepareMatchScript } from "../../live-match-data/script";
import type { Checkpoint } from "./run";

const eventActions: Record<MatchEvent["type"], readonly ActionKind[]> = {
  goal: ["goal"], chance: ["save", "miss"], penalty_missed: ["penalty_missed"],
  corner: ["corner"], free_kick: ["free_kick"], penalty: ["penalty"],
  yellow: ["yellow_card"], red: ["red_card"], injury: ["injury"], substitution: ["substitution"],
};

export function prepareBroadcast(id: string, checkpoint: Checkpoint, result: MatchResult, half: 1 | 2) {
  const { home, away } = checkpoint.state;
  const colors = { primaryColor: "#0B3D2E", secondaryColor: "#C9D1D9" };
  const teams = {
    home: { name: home.team.name, shortName: home.team.name, ...colors },
    away: { name: away.team.name, shortName: away.team.name, ...colors },
  };
  const players = [checkpoint.home, checkpoint.away].flatMap(({ players }) => players.map((p) => ({
    id: p.id, club_id: p.clubId, last_name: p.lastName, shirt_number: p.shirtNumber, position: p.position,
  })));
  const { script } = prepareMatchScript(id, displaySeed(id), result, teams, players);
  const actions = script.actions.filter(({ minute }) => half === 1 ? minute <= 45 : minute > 45);
  const origin = actions[0]?.t ?? 0;
  const timed = actions.map((action) => ({ ...action, t: action.t - origin }));
  const end = (action: ScriptAction | undefined) => action ? action.t + action.duration : 0;
  let cursor = 0;
  const events = result.events.filter(({ minute }) => half === 1 ? minute <= 45 : minute > 45)
    .map((event) => {
      const side = event.teamId === result.homeTeamId ? "home" : "away";
      const index = timed.findIndex((action, i) => i >= cursor && action.minute === event.minute &&
        (action.kind === "save" ? action.side !== side : action.side === side) &&
        eventActions[event.type].includes(action.kind));
      if (index >= 0) cursor = index + 1;
      const offset = index >= 0 ? timed[index]!.t : end(timed.findLast(({ minute }) => minute <= event.minute));
      return { event, offset };
    });

  return {
    duration: Math.ceil(end(timed.at(-1))), actions: timed, events,
    substitutes: timed.flatMap((action) => {
      const player = action.kind === "substitution" && script.players.find(({ id }) => id === action.target);
      return player ? [{ player, offset: action.t }] : [];
    }),
    players: half === 1 ? script.players.filter(({ id }) =>
      home.team.lineup.some((p) => p?.id === id) || away.team.lineup.some((p) => p?.id === id)) : [],
    lineups: script.lineups,
  };
}

export type HalfBroadcast = ReturnType<typeof prepareBroadcast>;
