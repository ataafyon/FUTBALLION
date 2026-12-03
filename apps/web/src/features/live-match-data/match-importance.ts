import { isMediumMoment, type MatchScript } from "@futballion/match-script";

export interface ImportanceContext {
  derby?: boolean;
  round?: number;
  pointsGap?: number;
  inTitleOrRelegationRace?: boolean;
  scoreGap?: number;
}

export function matchImportance({
  derby = false, round = 0, pointsGap, inTitleOrRelegationRace = false, scoreGap,
}: ImportanceContext) {
  const closingWeeks = round >= 26 && round <= 30;
  return Math.min(1, (derby ? 0.5 : 0)
    + (closingWeeks ? 0.2 : 0)
    + (closingWeeks && inTitleOrRelegationRace ? 0.2 : 0)
    + (pointsGap === undefined ? 0 : Math.max(0, 1 - pointsGap / 9) * 0.2)
    + (scoreGap === undefined ? 0 : Math.max(0, 1 - scoreGap / 3) * 0.2));
}

export function extendedHighlights(script: MatchScript, context: ImportanceContext, publishedThrough: number) {
  let scoreGap = 0;
  return script.actions.flatMap((action) => {
    if (action.t + action.duration > publishedThrough) return [];
    const important = matchImportance({ ...context, scoreGap }) >= 0.5;
    scoreGap = Math.abs(action.score.home - action.score.away);
    return important && isMediumMoment(action) ? [action.t] : [];
  });
}
