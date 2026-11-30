import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT, validateScript, type MatchScript } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
import { prepareMatchScript } from "./script";

const SEEDS = [1, 7, 42, 99, 123, 2026, 31337, 987654];

function scriptFor(seed: number): MatchScript {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
    id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
  })));
  return prepareMatchScript(`m${seed}`, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, players).script;
}

describe("spiker (önemli anlar)", () => {
  it("cümlelerin en az %70'i oyuncu adı içerir", () => {
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      const names = script.players.map(({ name }) => name.trim()).filter(Boolean);
      const lines = script.actions.filter(({ highlight }) => highlight).map(({ commentary }) => commentary);
      const named = lines.filter((line) => names.some((name) => line.includes(name)));
      expect(named.length / lines.length, `seed ${seed}`).toBeGreaterThanOrEqual(0.7);
    }
  });

  it("art arda iki önemli anda aynı cümle yok", () => {
    for (const seed of SEEDS) {
      const lines = scriptFor(seed).actions.filter(({ highlight }) => highlight).map(({ commentary }) => commentary);
      for (let i = 1; i < lines.length; i++) expect(lines[i], `seed ${seed} #${i}`).not.toBe(lines[i - 1]);
    }
  });

  it("goller dakika ve golcü adı içerir", () => {
    let goals = 0;
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      const names = new Map(script.players.map((player) => [player.id, player.name.trim()]));
      for (const goal of script.actions.filter(({ kind, highlight }) => kind === "goal" && highlight)) {
        goals++;
        expect(goal.commentary).toContain(goal.minute > 90 ? `90+${goal.minute - 90}'` : `${goal.minute}'`);
        if (goal.actor) expect(goal.commentary).toContain(names.get(goal.actor)!);
        expect(goal.commentary).toMatch(/Skor \d+-\d+ oldu\./);
      }
    }
    expect(goals).toBeGreaterThan(0);
  });

  it("sözleşmeye uyar: sakin eylemde metin yok, önemli eylemde boş değil; aynı seed aynı metin", () => {
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      expect(validateScript(script)).toEqual([]);
      expect(scriptFor(seed).actions.map(({ commentary }) => commentary))
        .toEqual(script.actions.map(({ commentary }) => commentary));
    }
  });
});
