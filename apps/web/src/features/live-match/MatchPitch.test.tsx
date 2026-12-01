import { simulateMatch } from "@futballion/engine";
import { kitColors } from "@futballion/kits";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
import { prepareMatchScript } from "../live-match-data/script";
import { MatchPitch } from "./MatchPitch";

const result = simulateMatch(HOME_TEAM, AWAY_TEAM, 3);
const rows = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
  id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
})));
const { script } = prepareMatchScript("m3", 3, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, rows);
const html = renderToStaticMarkup(createElement(MatchPitch, { script, readPosition: () => 0 }));
const count = (attribute: string) => html.match(new RegExp(`${attribute}="true"`, "g"))?.length ?? 0;

describe("MatchPitch (GÖR-25)", () => {
  it("saha 2 kale, 2 kale alanı, 2 penaltı noktası, 4 korner yayı ve santra noktası çizer", () => {
    expect(count("data-goal")).toBe(2);
    expect(count("data-goal-area")).toBe(2);
    expect(count("data-penalty-spot")).toBe(2);
    expect(count("data-penalty-arc")).toBe(2);
    expect(count("data-corner-arc")).toBe(4);
    expect(count("data-center-spot")).toBe(1);
    expect(count("data-player")).toBe(script.players.length);
    expect(count("data-referee")).toBe(1);
  });

  it("ev sahibi ve deplasman işaret renkleri kitColors çıktısıyla eşleşir; kaleci ayrı renkte", () => {
    const kits = kitColors(script.home, script.away);
    const markers = [...html.matchAll(/<span data-player="true" data-side="(home|away)"( data-goalkeeper="true")?[^>]*style="[^"]*background-color:(#[0-9a-f]{6});color:(#[0-9a-f]{6})/gi)];
    expect(markers).toHaveLength(script.players.length);
    for (const [, side, keeper, background, text] of markers) {
      const kit = keeper ? (side === "home" ? kits.homeGoalkeeper : kits.awayGoalkeeper) : kits[side as "home" | "away"];
      expect(background!.toLowerCase()).toBe(kit.color.toLowerCase());
      expect(text!.toLowerCase()).toBe(kit.numberColor.toLowerCase());
    }
  });
});
