// TV tarzı skor kutusu, gol bandı ve olay çizelgesi (GÖR-28). Saf ve testli.
// Kural: yalnızca oynatma anına kadar olanlar görünür (spoiler yok). Görüntü sonuca dokunmaz.
import type { MatchScript, ScriptAction, Side, TeamInfo } from "@futballion/match-script";

/** Gol bandı bu kadar süre görünür. */
export const GOAL_BANNER_MS = 3000;

export type TimelineKind = "goal" | "yellow_card" | "red_card";

const TIMELINE_KINDS: readonly TimelineKind[] = ["goal", "yellow_card", "red_card"];

export const TIMELINE_LABELS: Record<TimelineKind, { icon: string; label: string }> = {
  goal: { icon: "⚽", label: "Gol" },
  yellow_card: { icon: "🟨", label: "Sarı kart" },
  red_card: { icon: "🟥", label: "Kırmızı kart" },
};

export interface TimelineEntry {
  id: string;
  side: Side;
  kind: TimelineKind;
  minute: number;
  minuteLabel: string;
  name: string;
}

/** Skor kutusundaki kısa ad: kulübün 3 harfli kısaltması; yoksa adın ilk üç harfi. */
export function shortTeamName(team: Pick<TeamInfo, "name" | "shortName">): string {
  const short = team.shortName?.trim();
  if (short && [...short].length <= 4) return short.toLocaleUpperCase("tr-TR");
  return [...team.name.trim()].slice(0, 3).join("").toLocaleUpperCase("tr-TR");
}

/** "23'", uzatmada "90+2'". */
export function minuteLabel(minute: number): string {
  return minute > 90 ? `90+${minute - 90}'` : `${minute}'`;
}

function playerName(script: Pick<MatchScript, "players">, id: string | undefined): string {
  return (id && script.players.find((player) => player.id === id)?.name) || "Oyuncu";
}

function happened(action: ScriptAction, position: number) {
  return position >= 0 && action.t <= position;
}

/** Oynatma anına kadar olan goller ve kartlar, oluş sırasıyla. */
export function timelineAt(script: Pick<MatchScript, "actions" | "players">, position: number): TimelineEntry[] {
  return script.actions.flatMap((action) => {
    const kind = action.kind as TimelineKind;
    if (!TIMELINE_KINDS.includes(kind) || !action.side || !happened(action, position)) return [];
    return [{
      id: action.id, side: action.side, kind, minute: action.minute,
      minuteLabel: minuteLabel(action.minute), name: playerName(script, action.actor),
    }];
  });
}

/** Oynatma anındaki skor: o ana kadar atılmış son golün skoru (gol bandıyla aynı an). */
export function scoreAt(script: Pick<MatchScript, "actions">, position: number) {
  let score = { home: 0, away: 0 };
  for (const action of script.actions) {
    if (!happened(action, position)) break;
    if (action.kind === "goal") score = action.score;
  }
  return score;
}

export interface GoalBanner {
  id: string;
  side: Side;
  name: string;
  minuteLabel: string;
  score: { home: number; away: number };
}

/** Gol anından itibaren 3 sn boyunca gösterilecek bant; yoksa null. */
export function goalBannerAt(script: Pick<MatchScript, "actions" | "players">, position: number): GoalBanner | null {
  let banner: GoalBanner | null = null;
  for (const action of script.actions) {
    if (!happened(action, position)) break;
    if (action.kind !== "goal" || !action.side) continue;
    banner = position < action.t + GOAL_BANNER_MS
      ? { id: action.id, side: action.side, name: playerName(script, action.actor), minuteLabel: minuteLabel(action.minute), score: action.score }
      : null;
  }
  return banner;
}
