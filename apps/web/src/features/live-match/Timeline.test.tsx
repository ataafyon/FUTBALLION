import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
import { prepareMatchScript } from "../live-match-data/script";
import { Timeline } from "./Timeline";

const MARKED = new Set(["goal", "yellow_card", "red_card", "shot", "header"]);

function render(seed: number, limit: number, disabled = false) {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
    id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
  })));
  const { script } = prepareMatchScript(`m${seed}`, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, players);
  const html = renderToStaticMarkup(createElement(Timeline, {
    script, limit: limit < 0 ? script.durationMs : limit, disabled, valueText: "1. dakika", scrubber: createRef<HTMLInputElement>(), onSeek: () => {},
  }));
  return { script, html };
}

describe("Timeline bileşeni (GÖR-29)", () => {
  it("işaret düğmesi sayısı = oynatma sınırına kadar gol + kart + şut sayısı", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const fraction of [0.3, 1]) {
        const { script } = render(seed, -1);
        const limit = Math.round(script.durationMs * fraction);
        const { html } = render(seed, limit);
        const expected = script.actions.filter(({ kind, t }) => MARKED.has(kind) && t <= limit).length;
        expect(html.match(/data-marker="/g)?.length ?? 0).toBe(expected);
      }
    }
  });

  it("gol işareti erişilebilir adla ve çubuk yerinde; kilitliyken işaretler de kilitli", () => {
    const { script, html } = render(2, -1);
    const goal = script.actions.find(({ kind }) => kind === "goal");
    if (goal) expect(html).toContain(`aria-label="${goal.minute > 90 ? `90+${goal.minute - 90}` : goal.minute}&#x27; Gol (3 sn öncesinden izle)"`);
    expect(html).toContain('aria-label="Oynatma konumu"');
    const locked = render(2, -1, true).html;
    expect(locked.match(/data-marker="[^"]+" disabled=""/g)?.length).toBe(locked.match(/data-marker="/g)?.length);
  });
});
