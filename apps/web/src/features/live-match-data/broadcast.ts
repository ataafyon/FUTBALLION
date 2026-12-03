import { narrateScript } from "@futballion/commentary";
import { buildScript, type MatchScript, type ScriptAction } from "@futballion/match-script";
import type { Formation, MatchEvent, MatchResult, TeamInstructions } from "@futballion/shared";
import type { ZonedScript } from "./lineups";
import { displaySeed } from "./script";

export type Swap = { outgoingId: string; incomingId: string };
export type Intervention = { instructions: TeamInstructions; substitutions: Swap[]; formation?: Formation };
type PlayerOption = { id: string; name: string; keeper: boolean };
export type ManagerPanel = {
  clubId: string;
  instructions: TeamInstructions | null;
  remainingChanges: number;
  remainingWindows: number;
  lineup: PlayerOption[];
  bench: PlayerOption[];
  saved: Intervention | null;
};

export type Broadcast = {
  now: string;
  homeId: string;
  halftimeStarts: string;
  halftimeEnds: string;
  players: MatchScript["players"];
  lineups: ZonedScript["lineups"];
  manager: ManagerPanel | null;
  finished: boolean;
  halves: { start: string; duration: number; events: MatchEvent[]; actions: ScriptAction[]; substitutes: MatchScript["players"] }[];
};

export function buildLivePlayback(broadcast: Broadcast, teams: Pick<ZonedScript, "matchId" | "home" | "away">) {
  const [first, second] = broadcast.halves;
  if (!first) throw new Error("İlk yarı yayını bulunamadı.");
  const durationMs = first.duration + (second?.duration ?? 0);
  const actions = [...first.actions, ...(second?.actions ?? []).map((action) => ({ ...action, t: action.t + first.duration }))];
  const players = [...broadcast.players, ...first.substitutes, ...(second?.substitutes ?? [])];
  const script: ZonedScript = { ...teams, players, lineups: broadcast.lineups, durationMs, actions };
  const startAt = second ? Date.parse(second.start) - first.duration : Date.parse(first.start);
  return { script, startAt };
}

export function restoreFinishedExtraTime(playback: ReturnType<typeof buildLivePlayback>, result: MatchResult) {
  const { script } = playback;
  if ((!result.extraTime && !result.shootout) || script.actions.some((action) => action.kind === "extra_time")) return;
  const seed = displaySeed(script.matchId);
  const replay = narrateScript(buildScript(result, script, script.players, seed), seed);
  const extra = replay.actions.filter((action) => action.minute > 90);
  const origin = extra[0]?.t;
  if (origin === undefined) return;
  const start = script.actions.find((action) => action.kind === "full_time")?.t ?? script.durationMs;
  script.actions = [
    ...script.actions.filter((action) => action.kind !== "full_time"),
    ...extra.map((action) => ({ ...action, id: "uzatma-" + action.id, t: action.t - origin + start })),
  ];
  script.durationMs = replay.durationMs - origin + start;
  script.players = replay.players;
}

export function halftimeStats(events: MatchEvent[], homeId: string) {
  const home = { goals: 0, shots: 0, corners: 0, cards: 0 };
  const away = { ...home };
  for (const event of events) {
    const stats = event.teamId === homeId ? home : away;
    if (event.type === "goal") stats.goals++;
    if (event.type === "goal" || event.type === "chance" || event.type === "penalty_missed") stats.shots++;
    if (event.type === "corner") stats.corners++;
    if (event.type === "yellow" || event.type === "red") stats.cards++;
  }
  return { home, away };
}
