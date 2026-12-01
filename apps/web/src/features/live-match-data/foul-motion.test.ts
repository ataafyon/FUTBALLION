import { simulateMatch } from "@futballion/engine";
import { positionsAt, refereeAt } from "@futballion/match-motion";
import { DEMO_SCRIPT, metresBetween } from "@futballion/match-script";
import { expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
import { prepareMatchScript } from "./script";

it("motorun kartlarını korur ve faul, hakem, çıkış ve serbest vuruşu sekiz maçta ölçer", () => {
  const teams = { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away };
  const rows = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, i) => ({
    id: player.id, club_id: team.id, last_name: player.name, shirt_number: i + 1, position: player.position,
  })));
  let fouls = 0;
  let reds = 0;
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const redSeed = Array.from({ length: 128 }, (_, i) => i + 9).find((seed) =>
    simulateMatch(HOME_TEAM, AWAY_TEAM, seed).events.some(({ type }) => type === "red"));
  expect(redSeed).toBeDefined();
  for (const seed of [...seeds, redSeed!]) {
    const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const { script } = prepareMatchScript(`m${seed}`, seed, result, teams, rows);
    const cards = script.actions.filter(({ kind }) => kind === "yellow_card" || kind === "red_card");
    expect(cards.map(({ kind, actor, minute, side }) => [kind, actor, minute, side])).toEqual(
      result.events.filter(({ type }) => type === "yellow" || type === "red")
        .map(({ type, playerId, minute, teamId }) => [`${type}_card`, playerId, minute, teamId === HOME_TEAM.id ? "home" : "away"]),
    );
    for (const [i, action] of script.actions.entries()) {
      if (action.kind !== "foul") continue;
      fouls++;
      const { players, ball } = positionsAt(script, action.t + action.duration / 2);
      const label = `seed ${seed}, dakika ${action.minute}`;
      expect(metresBetween(players[action.actor!], players[action.target!]), label).toBeLessThanOrEqual(1.2);
      expect(metresBetween(players[action.target!], ball), label).toBeLessThanOrEqual(1.2);
      const restart = script.actions.slice(i + 1).find(({ ball }) => ball);
      expect(restart?.kind, label).toBe("free_kick");
      expect(metresBetween(restart!.ball!.from, ball), label).toBeLessThanOrEqual(1.5);
    }
    for (const card of cards) {
      for (let offset = 0; offset < card.duration; offset += 100) {
        const time = card.t + offset;
        const referee = refereeAt(script, time);
        expect(referee).toMatchObject({ clip: "show_card", card: card.kind === "red_card" ? "red" : "yellow" });
        expect(metresBetween(referee, positionsAt(script, time).players[card.actor!]),
          `seed ${seed}, dakika ${card.minute}, kart başlangıcından ${offset} ms`).toBeLessThanOrEqual(4);
      }
      if (card.kind === "red_card") {
        reds++;
        const player = positionsAt(script, card.t + 15_000).players[card.actor!];
        expect(player.y < 0 || player.y > 68, `seed ${seed}, dakika ${card.minute}`).toBe(true);
      }
    }
  }
  expect(fouls).toBeGreaterThan(0);
  expect(reds).toBeGreaterThan(0);
}, 30_000);
