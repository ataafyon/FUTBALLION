import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it, vi } from "vitest";
import { matchFrame, matchTimeLabel } from "../../../live-match/lib/clock";
import { redrawOnTextChange, scoreboardText } from "./text";

describe("Stadyum skor tabelası", () => {
  it("Oynatma ve geri sarmada maç karesinin skorunu ve saatini gösterir", () => {
    const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
    for (const at of [goal.t, goal.t + goal.duration, DEMO_SCRIPT.durationMs, 0]) {
      const frame = matchFrame(DEMO_SCRIPT, at);
      expect(scoreboardText(frame)).toEqual({
        score: `${frame.score.home} – ${frame.score.away}`,
        time: matchTimeLabel(frame),
      });
    }
  });

  it("Metin aynıyken tekrar çizmez, saat veya skor değişince çizer", () => {
    const draw = vi.fn();
    const redraw = redrawOnTextChange(draw);
    redraw("0 – 0", "00:01");
    redraw("0 – 0", "00:01");
    expect(draw).toHaveBeenCalledTimes(1);
    redraw("0 – 0", "00:02");
    redraw("1 – 0", "00:02");
    expect(draw.mock.calls).toEqual([["0 – 0", "00:01"], ["0 – 0", "00:02"], ["1 – 0", "00:02"]]);
  });
});
