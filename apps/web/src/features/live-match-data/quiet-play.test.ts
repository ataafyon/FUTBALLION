import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
import { DEMO_SCRIPT, metresBetween, type MatchScript, type ScriptAction } from "@futballion/match-script";
import { PITCH_BANDS, PITCH_LANES } from "@futballion/shared";
import { expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
import { prepareMatchScript } from "./script";

// GÖR-08: sakin oyunun çeşitliliği gerçek motor çıktısında, sekiz maçta ölçülür.
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const quiet = (action: ScriptAction) => !action.highlight && !action.restart;
const wing = (y: number) => y < 13.6 || y > 54.4;
const zoneOf = (x: number, y: number) =>
  Math.min(PITCH_BANDS - 1, Math.floor(x / (105 / PITCH_BANDS))) * PITCH_LANES
  + Math.min(PITCH_LANES - 1, Math.floor(y / (68 / PITCH_LANES)));

function scriptFor(seed: number): MatchScript {
  const rows = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, i) => ({
    id: player.id, club_id: team.id, last_name: player.name, shirt_number: i + 1, position: player.position,
  })));
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  return prepareMatchScript(`m${seed}`, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, rows).script;
}

function measure(script: MatchScript) {
  const zones = new Set<number>();
  for (let ms = 0; ms < script.durationMs; ms += 100) {
    const { ball } = positionsAt(script, ms);
    if (ball.z < 0.05 && ball.x >= 0 && ball.x <= 105 && ball.y >= 0 && ball.y <= 68) zones.add(zoneOf(ball.x, ball.y));
  }
  let quietSamples = 0;
  let wingSamples = 0;
  for (const action of script.actions.filter(quiet)) {
    for (let ms = action.t; ms < action.t + action.duration; ms += 100) {
      quietSamples++;
      if (wing(positionsAt(script, ms).ball.y)) wingSamples++;
    }
  }
  const passes = script.actions.filter((action) => quiet(action) && action.ball
    && (action.kind === "pass" || action.kind === "long_ball"));
  const lengths = passes.map(({ ball }) => metresBetween(ball!.from, ball!.to));
  const mean = lengths.reduce((sum, length) => sum + length, 0) / lengths.length;
  const deviation = Math.sqrt(lengths.reduce((sum, length) => sum + (length - mean) ** 2, 0) / lengths.length);
  return {
    zones: zones.size,
    wing: wingSamples / quietSamples,
    passes: lengths.length,
    deviation,
    long: lengths.filter((length) => length > 20).length / lengths.length,
  };
}

it("sakin oyun sahanın çoğunu, kanatları ve farklı pas boylarını kullanır", () => {
  for (const seed of SEEDS) {
    const result = measure(scriptFor(seed));
    const label = `seed ${seed}: ${JSON.stringify(result)}`;
    expect(result.zones, label).toBeGreaterThanOrEqual(24);
    expect(result.deviation, label).toBeGreaterThanOrEqual(6);
    expect(result.long, label).toBeGreaterThanOrEqual(0.15);
    expect(result.wing, label).toBeGreaterThanOrEqual(0.2);
  }
}, 60_000);

it("sakin paslar ve top sürmeler gerçekçi hızda, sakin dakika 2 sn", () => {
  for (const seed of SEEDS) {
    const script = scriptFor(seed);
    for (const action of script.actions.filter(quiet)) {
      const label = `seed ${seed}, dakika ${action.minute}, ${action.kind}`;
      if (action.minute !== 45) expect(action.duration, label).toBeLessThanOrEqual(2000 + 1e-6);
      if (!action.ball) continue;
      const length = metresBetween(action.ball.from, action.ball.to);
      if (action.kind === "dribble") {
        expect(1000 * length / action.duration, label).toBeLessThanOrEqual(7);
      } else if (length > 0) {
        const speed = 1000 * length / (action.duration - (action.windupMs ?? 0));
        expect(speed, label).toBeGreaterThanOrEqual(12);
        expect(speed, label).toBeLessThanOrEqual(25);
      }
    }
  }
}, 60_000);

it("önemli an, topun sakin oyunda bıraktığı yerden ve çoğunlukla doğru takımda başlar", () => {
  let magicTakeovers = 0;
  for (const seed of SEEDS) {
    const script = scriptFor(seed);
    script.actions.forEach((action, index) => {
      const previous = script.actions[index - 1];
      if (!action.highlight || !previous || !quiet(previous) || !previous.ball) return;
      // Önemli anın topu hareket ettiren ilk eylemi. Duran topun yerine top hazırlıkta taşınır (GÖR-07).
      const first = script.actions.slice(index).find(({ ball }) => ball);
      if (!first?.ball || first.kickoffPositions || first.setPiecePositions) return;
      expect(metresBetween(first.ball.from, previous.ball.to), `seed ${seed}, dakika ${action.minute}`).toBeLessThanOrEqual(1);
    });
    // Sakin oyun topu önemli anı oynayacak takıma verir; atak başında topsuz "araya girme" azalır.
    magicTakeovers += script.actions.filter((action) => action.kind === "interception" && !action.ball).length;
  }
  // Yönlendirme öncesi aynı sekiz maçta 85 idi.
  expect(magicTakeovers).toBeLessThanOrEqual(60);
}, 60_000);
