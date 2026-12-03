import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import { GOAL_BANNER_MS, goalBannerAt, minuteLabel, scoreAt, shortTeamName, timelineAt } from "./scoreboard";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 13, 21];

function scriptFor(seed: number) {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
    id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
  })));
  const { script } = prepareMatchScript(`m${seed}`, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, players);
  return { result, script };
}

describe("skor kutusu, gol bandı ve olay çizelgesi (GÖR-28)", () => {
  it("oynatma başında (0 ve bekleme) çizelge boş, skor 0-0, bant yok", () => {
    for (const seed of SEEDS) {
      const { script } = scriptFor(seed);
      for (const position of [-1, 0]) {
        expect(timelineAt(script, position)).toEqual([]);
        expect(scoreAt(script, position)).toEqual({ home: 0, away: 0 });
        expect(goalBannerAt(script, position)).toBeNull();
      }
    }
  });

  it("bir golden sonra o gol dakika ve adla listelenir; gelecekteki goller listede yok", () => {
    let checked = 0;
    for (const seed of SEEDS) {
      const { script } = scriptFor(seed);
      const goals = script.actions.filter(({ kind }) => kind === "goal");
      for (const [index, goal] of goals.entries()) {
        const name = script.players.find(({ id }) => id === goal.actor)!.name;
        const timeline = timelineAt(script, goal.t);
        const listedGoals = timeline.filter(({ kind }) => kind === "goal");
        expect(listedGoals).toHaveLength(index + 1);
        expect(listedGoals.at(-1)).toMatchObject({ id: goal.id, name, minute: goal.minute, side: goal.side });
        for (const future of goals.slice(index + 1)) {
          if (future.t > goal.t) expect(timeline.some(({ id }) => id === future.id)).toBe(false);
        }
        expect(timelineAt(script, goal.t - 1).some(({ id }) => id === goal.id)).toBe(false);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it("kartlar da oluş anından sonra listelenir; çizelge yalnızca gol ve kart içerir", () => {
    for (const seed of SEEDS) {
      const { script } = scriptFor(seed);
      const all = timelineAt(script, script.durationMs);
      const expected = script.actions.filter(({ kind, side }) =>
        side && (kind === "goal" || kind === "yellow_card" || kind === "red_card"));
      expect(all.map(({ id }) => id)).toEqual(expected.map(({ id }) => id));
    }
  });

  it("gol anında bantta golcünün adı, dakikası ve yeni skor; 3 sn sonra bant kalkar", () => {
    for (const seed of SEEDS) {
      const { script } = scriptFor(seed);
      const goals = script.actions.filter(({ kind }) => kind === "goal");
      for (const [index, goal] of goals.entries()) {
        const name = script.players.find(({ id }) => id === goal.actor)!.name;
        expect(goalBannerAt(script, goal.t)).toEqual({
          id: goal.id, side: goal.side, name, minuteLabel: minuteLabel(goal.minute), score: goal.score,
        });
        expect(scoreAt(script, goal.t)).toEqual(goal.score);
        const next = goals[index + 1];
        const after = goalBannerAt(script, goal.t + GOAL_BANNER_MS);
        if (!next || next.t > goal.t + GOAL_BANNER_MS) expect(after).toBeNull();
      }
    }
  });

  it("maç sonunda skor motor sonucuyla aynı", () => {
    for (const seed of SEEDS) {
      const { result, script } = scriptFor(seed);
      expect(scoreAt(script, script.durationMs)).toEqual({ home: result.homeGoals, away: result.awayGoals });
    }
  });

  it("dakika etiketi ve kısa ad", () => {
    expect(minuteLabel(23)).toBe("23'");
    expect(minuteLabel(90)).toBe("90'");
    expect(minuteLabel(92)).toBe("90+2'");
    expect(shortTeamName({ name: "Yıldızspor", shortName: "yld" })).toBe("YLD");
    expect(shortTeamName({ name: "İdman Yurdu", shortName: "" })).toBe("İDM");
    expect(shortTeamName({ name: "Poyraz Gücü", shortName: "Poyraz Gücü" })).toBe("POY");
  });
});
