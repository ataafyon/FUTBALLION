import type { MatchEventType, MatchResult } from "@futballion/shared";
import { createRng } from "./rng";
import { EVENT_TEMPLATES } from "./templates";

export { commentaryFor, createCommentaryRng } from "./live";
export { narrateScript } from "./narrate";

export type CommentaryKind = MatchEventType | "kickoff" | "halftime" | "fulltime";

export interface CommentaryLine {
  minute: number;
  text: string;
  kind: CommentaryKind;
}

export interface CommentaryOptions {
  homeName: string;
  awayName: string;
  playerNames: Readonly<Partial<Record<string, string>>>;
  seed: number;
}

function lookupPlayerName(playerNames: CommentaryOptions["playerNames"], id?: string): string | undefined {
  return id && Object.hasOwn(playerNames, id) ? playerNames[id]?.trim() : undefined;
}

/** Cümle başındaki küçük harfi büyütür; "bir oyuncu" gibi yedek adlar cümle ortasında küçük kalır. */
function capitalizeSentences(text: string): string {
  return text.replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_, start: string, letter: string) => start + letter.toLocaleUpperCase("tr-TR"));
}

export function commentate(
  result: MatchResult,
  { homeName, awayName, playerNames, seed }: CommentaryOptions,
): CommentaryLine[] {
  const rng = createRng(seed);
  const lines: CommentaryLine[] = [];
  let homeGoals = 0;
  let awayGoals = 0;
  let halftimeAdded = false;

  function addLine(minute: number, kind: CommentaryKind, text: string) {
    lines.push({ minute, kind, text: `${minute}' ${text}` });
  }

  function score(home: number, away: number) {
    return `${homeName} ${home}-${away} ${awayName}`;
  }

  function addHalftime() {
    addLine(45, "halftime", `İlk yarı sona erdi. ${score(homeGoals, awayGoals)}.`);
    halftimeAdded = true;
  }

  addLine(0, "kickoff", `İlk düdük çaldı! ${homeName} ile ${awayName} karşı karşıya.`);

  const events = [...result.events].sort((a, b) => a.minute - b.minute);
  for (const event of events) {
    if (event.minute > 45 && !halftimeAdded) addHalftime();

    const isHome = event.teamId === result.homeTeamId;
    const isAway = event.teamId === result.awayTeamId;
    const team = isHome ? homeName : isAway ? awayName : "Takım";
    const player = lookupPlayerName(playerNames, event.playerId) || "bir oyuncu";
    const replacement = lookupPlayerName(playerNames, event.replacementId) || "bir yedek oyuncu";

    const templates = EVENT_TEMPLATES[event.type];
    const template = templates[Math.floor(rng() * templates.length)] ?? templates[0];
    let text = capitalizeSentences(template({ team, player, replacement }));
    if (event.type === "goal") {
      if (isHome) homeGoals++;
      else if (isAway) awayGoals++;
      text += ` ${score(homeGoals, awayGoals)}.`;
    }
    addLine(event.minute, event.type, text);
  }

  if (!halftimeAdded) addHalftime();
  const finalMinute = Math.max(90, events.at(-1)?.minute ?? 0);
  addLine(finalMinute, "fulltime", `Son düdük çaldı! ${score(result.homeGoals, result.awayGoals)}.`);
  return lines;
}
