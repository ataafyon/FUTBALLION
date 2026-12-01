import { matchTimeLabel, type matchFrame } from "../../../live-match/lib/clock";

export function scoreboardText(frame: Pick<ReturnType<typeof matchFrame>, "score" | "minute" | "second">) {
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
