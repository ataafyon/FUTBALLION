import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { beforeAll, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import { measureVisualQuality } from "./visual-quality";

const seeds = [1, 2, 3, 42, 158, 5, 7, 19];
const reports: Array<{ seed: number } & ReturnType<typeof measureVisualQuality>> = [];

beforeAll(() => {
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, index) => ({
    id: player.id, club_id: team.id, last_name: player.name, shirt_number: index + 1, position: player.position,
  })));
  for (const seed of seeds) {
    const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const { script } = prepareMatchScript(`m${seed}`, seed, result, DEMO_SCRIPT, players);
    reports.push({ seed, ...measureVisualQuality(script) });
  }
  console.table(reports.map((report) => Object.fromEntries(
    Object.entries(report).map(([key, value]) => [key, value === null ? "örnek yok" : Number(value.toFixed(3))]),
  )));
}, 30_000);

it("sekiz senaryoda ölçüm üretir", () => {
  expect(reports).toHaveLength(seeds.length);
  for (const { seed, saveContactP90, foulContactP90, ...metrics } of reports) {
    for (const [name, value] of Object.entries(metrics)) {
      expect(value !== null && Number.isFinite(value), `Tohum ${seed}: ${name}`).toBe(true);
    }
    expect(metrics.shotTargetCount, `Tohum ${seed}`).toBeGreaterThan(0);
    for (const value of [saveContactP90, foulContactP90]) {
      if (value !== null) expect(Number.isFinite(value)).toBe(true);
    }
  }
  expect(reports.some(({ saveContactP90 }) => saveContactP90 !== null)).toBe(true);
  expect(reports.some(({ foulContactP90 }) => foulContactP90 !== null)).toBe(true);
});

it.each(seeds)("3D-5 sınırları korunur (tohum %i)", (seed) => {
  const report = reports.find((row) => row.seed === seed)!;
  const limits = {
    strikeP50: 0.6,
    strikeP90: 1.2,
    strikeMax: 2.5,
    ballJumpMax: 4,
  } as const;
  for (const metric of Object.keys(limits) as Array<keyof typeof limits>) {
    expect(report[metric], metric).not.toBeNull();
    expect(report[metric], metric).toBeLessThanOrEqual(limits[metric]);
  }
  expect(report.orphanRatio).not.toBeNull();
  expect(report.orphanRatio).toBeLessThan(0.03);
});

it.todo("Santra diziliminde oyuncular kendi yarı sahalarında kalır");
it.todo("Takım boyu ilgili görsel kartın sınırlarında kalır");
it.todo("Kaleci kale çizgisine ve merkezine göre uygun konumda kalır");
it.todo("Şut hedefleri yeterince çeşitlidir");
it.todo("Kaleci kurtarış anında topa yeterince yakındır");
it.todo("Faul temasında iki oyuncu birbirine yeterince yakındır");
