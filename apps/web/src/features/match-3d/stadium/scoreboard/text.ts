import { knockoutScore } from "@futballion/match-script";
import { matchTimeLabel, type matchFrame } from "../../../live-match/lib/clock";

export function scoreboardText(frame: Pick<ReturnType<typeof matchFrame>, "score" | "minute" | "second"> & Partial<Pick<ReturnType<typeof matchFrame>, "extraTime" | "shootout">>) {
  if (frame.extraTime || frame.shootout) {
    return { score: knockoutScore(frame.score, Boolean(frame.extraTime), frame.shootout), time: matchTimeLabel(frame) };
  }
  return { score: `${frame.score.home} – ${frame.score.away}`, time: matchTimeLabel(frame) };
}

export function redrawOnTextChange(draw: (score: string, time: string) => void) {
  let previousScore: string | undefined;
  let previousTime: string | undefined;
  return (score: string, time: string) => {
    if (score === previousScore && time === previousTime) return;
    draw(score, time);
    previousScore = score;
    previousTime = time;
  };
}
