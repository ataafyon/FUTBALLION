import type { MatchEvent, MatchResult, Zone as PitchZone } from "@futballion/shared";
import { eventZone } from "../../live-match/lib/zones";

type Zone = "defense" | "midfield" | "attack";
type Lane = "left" | "center" | "right";

export interface BallPosition {
  zone: Zone;
  lane: Lane;
  side: "home" | "away";
  pitchZone?: PitchZone;
}

interface MatchFrame {
  minute: number;
  events: MatchEvent[];
  ball: BallPosition;
  homeGoals: number;
  awayGoals: number;
}

const openPlayZones: Zone[] = ["midfield", "defense", "midfield", "attack"];
const lanes: Lane[] = ["center", "left", "right"];

export function buildMatchTimeline(result: MatchResult): MatchFrame[] {
  const eventsByMinute = new Map<number, MatchEvent[]>();
  let lastMinute = 90;
  for (const event of result.events) {
    const events = eventsByMinute.get(event.minute) ?? [];
    events.push(event);
    eventsByMinute.set(event.minute, events);
    lastMinute = Math.max(lastMinute, event.minute);
  }

  let homeGoals = 0;
  let awayGoals = 0;
  return Array.from({ length: lastMinute + 1 }, (_, minute) => {
    const events = eventsByMinute.get(minute) ?? [];
    const goal = events.findLast((event) => event.type === "goal");
    const chance = events.findLast((event) => event.type === "chance");
    const focus = goal ?? chance ?? events.findLast((event) => eventZone(event)) ?? events.at(-1);

    for (const event of events) {
      if (event.type !== "goal") continue;
      if (event.teamId === result.homeTeamId) homeGoals++;
      if (event.teamId === result.awayTeamId) awayGoals++;
    }

    const ball: BallPosition = {
      pitchZone: focus && eventZone(focus),
      zone: goal || chance ? "attack" : focus ? "midfield" : openPlayZones[minute % openPlayZones.length],
      lane: goal ? "center" : lanes[minute % lanes.length],
      side: focus
        ? focus.teamId === result.awayTeamId ? "away" : "home"
        : Math.floor(minute / openPlayZones.length) % 2 ? "away" : "home",
    };

    return { minute, events, ball, homeGoals, awayGoals };
  });
}
