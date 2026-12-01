import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
import { prepareMatchScript } from "../live-match-data/script";
import { goalBannerAt, scoreAt, timelineAt } from "./lib/scoreboard";
import { EventTimeline, GoalBand, Scorebug } from "./Scorebug";

const teams = { home: { ...DEMO_SCRIPT.home, name: "Yıldızspor", shortName: "YLD" }, away: { ...DEMO_SCRIPT.away, name: "Poyraz Gücü", shortName: "POY" } };

function firstGoalScript() {
  for (let seed = 1; seed < 50; seed++) {
    const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
      id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
    })));
    const { script } = prepareMatchScript(`m${seed}`, seed, result, teams, players);
    const goal = script.actions.find(({ kind }) => kind === "goal");
    if (goal) return { script, goal };
  }
  throw new Error("Gollü maç bulunamadı.");
}

describe("Scorebug bileşenleri (GÖR-28)", () => {
  const { script, goal } = firstGoalScript();
  const scorer = script.players.find(({ id }) => id === goal.actor)!.name;

  it("skor kutusu kısa adları, skoru, saati ve takım renkli şeritleri gösterir", () => {
    const html = renderToStaticMarkup(createElement(Scorebug, { teams, score: { home: 1, away: 0 }, clock: "23:41" }));
    expect(html).toContain(">YLD<");
    expect(html).toContain(">1 – 0<");
    expect(html).toContain(">POY<");
    expect(html).toContain(">23:41<");
    expect(html).toContain(`background-color:${teams.home.primaryColor}`);
    expect(html).toContain(`background-color:${teams.away.primaryColor}`);
  });

  it("oynatma 0'da olay çizelgesi boş (hiç çizilmez)", () => {
    expect(renderToStaticMarkup(createElement(EventTimeline, { teams, entries: timelineAt(script, 0) }))).toBe("");
  });

  it("golden sonra çizelgede golcü dakikasıyla görünür", () => {
    const html = renderToStaticMarkup(createElement(EventTimeline, { teams, entries: timelineAt(script, goal.t) }));
    expect(html).toContain(`${goal.minute}&#x27;</span> ${scorer}`);
    expect(html).toContain("Gol</span>");
  });

  it("gol anında gol bandında golcünün adı ve yeni skor var; gol yoksa bant yok", () => {
    const html = renderToStaticMarkup(createElement(GoalBand, { teams, banner: goalBannerAt(script, goal.t) }));
    expect(html).toContain("GOL!");
    expect(html).toContain(scorer);
    const { home, away } = scoreAt(script, goal.t);
    expect(html).toContain(`YLD ${home} – ${away} POY`);
    expect(renderToStaticMarkup(createElement(GoalBand, { teams, banner: goalBannerAt(script, 0) }))).toBe("");
  });
});
