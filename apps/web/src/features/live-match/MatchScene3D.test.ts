import { simulateMatch } from "@futballion/engine";
import { colorDifference, kitColors, MIN_KIT_DIFFERENCE } from "@futballion/kits";
import { assistantRefereesAt, positionsAt, refereeAt } from "@futballion/match-motion";
import { actionAt, DEMO_SCRIPT, metresBetween } from "@futballion/match-script";
import { expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
import { prepareMatchScript } from "../live-match-data/script";
import { refereeShirt } from "./MatchScene3D";

const teams = { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away };
const rows = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, i) => ({
  id: player.id, club_id: team.id, last_name: player.name, shirt_number: i + 1, position: player.position,
})));

it("dokuz maç boyunca hakemlerin konumlarını ve kart pozlarını ölçer", () => {
  let cardFrames = 0;
  let clearCardFrames = 0;
  let alignedFrames = 0;
  const cardColors = new Set<string>();
  const redSeed = Array.from({ length: 128 }, (_, index) => index + 9).find((seed) =>
    simulateMatch(HOME_TEAM, AWAY_TEAM, seed).events.some(({ type }) => type === "red"));
  expect(redSeed).toBeDefined();
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8, redSeed!];
  for (const seed of seeds) {
    const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const { script } = prepareMatchScript(`m${seed}`, seed, result, teams, rows);
    const outfield = script.players.filter(({ role }) => role !== "GK");
    const inactive = new Set(script.actions.filter(({ kind }) => kind === "substitution").flatMap(({ target }) => target ?? []));
    let changeIndex = 0;
    const changes = script.actions.filter(({ kind }) => ["substitution", "red_card", "injury"].includes(kind));
    for (let ms = 0; ms <= script.durationMs; ms += 100) {
      while (changes[changeIndex]) {
        const change = changes[changeIndex]!;
        if (ms < change.t + (change.kind === "substitution" ? 0 : change.duration)) break;
        if (change.actor) inactive.add(change.actor);
        if (change.kind === "substitution" && change.target) inactive.delete(change.target);
        changeIndex++;
      }
      const motion = positionsAt(script, ms);
      const referee = refereeAt(script, ms, motion);
      const action = actionAt(script, ms);
      const card = action && ms < action.t + action.duration &&
        (action.kind === "yellow_card" || action.kind === "red_card") ? action : undefined;
      if (referee.x < 0 || referee.x > 105 || referee.y < 0 || referee.y > 68) {
        throw new Error(`Hakem saha dışında (tohum ${seed}, ${ms} ms).`);
      }
      const closest = Math.min(...Object.values(motion.players).map((point) => metresBetween(point, referee)));
      if (card) {
        cardFrames++;
        if (closest >= 1.2) clearCardFrames++;
        expect(referee.clip).toBe("show_card");
        expect(referee.card).toBe(card.kind === "yellow_card" ? "yellow" : "red");
        cardColors.add(referee.card!);
      } else if (closest < 1.5 || referee.clip) {
        throw new Error(`Hakem mesafesi veya pozu hatalı (tohum ${seed}, ${ms} ms).`);
      }
      const [home, away] = assistantRefereesAt(script, ms, motion);
      if (home.y <= 68 || home.y > 69.5 || away.y >= 0 || away.y < -1.5) {
        throw new Error(`Yan hakem taç çizgisinden uzak (tohum ${seed}, ${ms} ms).`);
      }
      const defending = outfield.filter(({ id }) => !inactive.has(id) && motion.players[id]!.y >= 0 && motion.players[id]!.y <= 68);
      const homeXs = defending.filter(({ side }) => side === "home").map(({ id }) => motion.players[id]!.x);
      const awayXs = defending.filter(({ side }) => side === "away").map(({ id }) => motion.players[id]!.x);
      if (home.x < 0 || home.x > 52.5 || away.x < 52.5 || away.x > 105 ||
        Math.abs(home.x - Math.min(52.5, ...homeXs)) > 2 || Math.abs(away.x - Math.max(52.5, ...awayXs)) > 2) {
        throw new Error(`Yan hakem savunmayla aynı hizada değil (tohum ${seed}, ${ms} ms).`);
      }
      if (home.x < 52.5 && away.x > 52.5) alignedFrames++;
    }
  }
  expect(cardFrames).toBeGreaterThan(0);
  expect(cardColors).toEqual(new Set(["yellow", "red"]));
  expect(clearCardFrames / cardFrames).toBeGreaterThanOrEqual(0.95);
  expect(alignedFrames).toBeGreaterThan(0);
}, 30_000);

it("hakem formasını iki takımın saha ve kaleci formalarından ayırır", () => {
  const palette = ["#0e0f14", "#c9d1d9", "#a6ff4d", "#d4af37", "#00ffff", "#ff00ff", "#ffff00", "#0000ff", "#ff0000", "#000000", "#ffffff"];
  for (const primaryColor of palette) {
    for (const otherColor of palette) {
      const kits = kitColors({ primaryColor, secondaryColor: "#0b3d2e" }, { primaryColor: otherColor, secondaryColor: "#1f7a4e" });
      const shirt = refereeShirt(kits);
      for (const { color } of Object.values(kits)) {
        expect(colorDifference(shirt, color)).toBeGreaterThanOrEqual(MIN_KIT_DIFFERENCE);
      }
    }
  }
});
