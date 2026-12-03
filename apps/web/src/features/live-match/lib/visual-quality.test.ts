import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
import { DEMO_SCRIPT, inPenaltyArea, metresBetween, type MatchScript } from "@futballion/match-script";
import { beforeAll, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import { measureVisualQuality } from "./visual-quality";

const seeds = [1, 2, 3, 42, 158, 5, 7, 19];
const reports: Array<{ seed: number } & ReturnType<typeof measureVisualQuality>> = [];
const scripts = new Map<number, MatchScript>();

beforeAll(() => {
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, index) => ({
    id: player.id, club_id: team.id, last_name: player.name, shirt_number: index + 1, position: player.position,
  })));
  for (const seed of seeds) {
    const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const { script } = prepareMatchScript(`m${seed}`, seed, result, DEMO_SCRIPT, players);
    scripts.set(seed, script);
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
it.each(seeds)("Kaleci teması ve çelme sonrası top yolu tutarlıdır (tohum %i)", (seed) => {
  const script = scripts.get(seed)!;
  const saves = script.actions.filter(({ kind }) => kind === "save");
  expect(saves.length).toBeGreaterThan(0);
  for (const save of saves) {
    const frame = positionsAt(script, save.t);
    expect(metresBetween(frame.players[save.actor!]!, frame.ball), save.id).toBeLessThanOrEqual(1.6);
    expect(frame.ball.z).toBeCloseTo(1.2);
    const next = script.actions[script.actions.indexOf(save) + 1]!;
    expect(metresBetween(next.ball!.from, save.ball!.to), save.id).toBeLessThanOrEqual(1);
    if (metresBetween(save.ball!.from, save.ball!.to) === 0) {
      expect(next.actor).toBe(save.actor);
      expect(["pass", "long_ball"]).toContain(next.kind);
      expect(positionsAt(script, save.t + save.duration / 2).ball).toEqual(frame.ball);
    } else {
      expect(next.actor).toBe(save.target);
      expect(next.kind).toBe(save.ball!.to.x < 0 || save.ball!.to.x > 105 ? "corner" : "interception");
    }
  }
  for (const action of script.actions) {
    if (action.kind !== "dribble" || !action.ball) continue;
    const keeper = script.players.find(({ id, role }) => id === action.actor && role === "GK");
    if (!keeper) continue;
    for (let ms = action.t; ms < action.t + action.duration; ms += 100) {
      const { ball } = positionsAt(script, ms);
      expect(metresBetween(ball, inPenaltyArea(ball, keeper.side))).toBeCloseTo(0);
    }
  }
});
it.todo("Faul temasında iki oyuncu birbirine yeterince yakındır");

it.each(seeds)("Top kapma, pas arası ve sahiplik mesafeleri korunur (tohum %i)", (seed) => {
  const script = scripts.get(seed)!;
  const tackles = script.actions.filter(({ kind }) => kind === "tackle");
  expect(tackles.length).toBeGreaterThanOrEqual(3);
  const interceptions = script.actions.filter(({ kind }) => kind === "interception");
  expect(interceptions.length).toBeGreaterThan(0);
  const cuts = interceptions.filter((action) => {
    const previous = script.actions[script.actions.indexOf(action) - 1];
    return previous?.kind === "pass" && !previous.target;
  });
  expect(cuts.length).toBeGreaterThan(0);
  for (const cut of cuts) {
    const pass = script.actions[script.actions.indexOf(cut) - 1]!;
    expect(pass.kind).toBe("pass");
    expect(pass.target).toBeUndefined();
    const start = positionsAt(script, pass.t);
    const contact = positionsAt(script, cut.t + cut.windupMs!);
    expect(metresBetween(contact.ball, pass.ball!.to)).toBeLessThan(1e-8);
    expect(metresBetween(start.players[cut.actor!]!, pass.ball!.to)).toBeGreaterThan(
      metresBetween(contact.players[cut.actor!]!, pass.ball!.to),
    );
  }
  for (const action of [...tackles, ...interceptions]) {
    const contact = action.t + action.windupMs!;
    const { players, ball, possessionOwner } = positionsAt(script, contact);
    expect(metresBetween(players[action.actor!]!, ball), action.id).toBeLessThanOrEqual(1);
    if (action.kind === "tackle") {
      expect(metresBetween(players[action.actor!]!, players[action.target!]!), action.id).toBeLessThanOrEqual(1);
    }
    expect(possessionOwner, action.id).toBe(action.actor);
  }
  const times = new Set(script.actions.map(({ t, duration }) => t + duration));
  for (let ms = 0; ms < script.durationMs; ms += 100) times.add(ms);
  for (const ms of times) {
    const { players, ball, possessionOwner } = positionsAt(script, ms);
    if (possessionOwner) expect(metresBetween(players[possessionOwner]!, ball)).toBeLessThanOrEqual(1.5);
  }
});
