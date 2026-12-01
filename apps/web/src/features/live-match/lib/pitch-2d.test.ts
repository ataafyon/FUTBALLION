import { simulateMatch } from "@futballion/engine";
import { kitColors } from "@futballion/kits";
import { positionsAt } from "@futballion/match-motion";
import { DEMO_SCRIPT, actionAt } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import {
  BALL_SIZE, MARKER_SIZE, ballDisplay, ballHolder, contrastRatio, createBallTracker, markerColors, pitchMarkings,
  pitchPercent, playerMarkerColors,
} from "./pitch-2d";
import { ballRelease, prepareGoalStaging, stagedBallAt, stagedGoalAt } from "./staging";

function scriptFor(seed: number) {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
    id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
  })));
  return prepareMatchScript(`m${seed}`, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, players).script;
}

describe("2D saha (GÖR-25)", () => {
  it("x=0 ve x=105'teki oyuncunun işaret merkezi kapsayıcının %2–98 aralığında (kenar payı)", () => {
    for (const [x, y] of [[0, 0], [105, 68], [0, 34], [105, 34], [52.5, 0], [52.5, 68]] as const) {
      const { left, top } = pitchPercent(x, y);
      for (const value of [left, top]) {
        expect(value).toBeGreaterThanOrEqual(2);
        expect(value).toBeLessThanOrEqual(98);
      }
    }
    // Yarım işaret bile kesilmez: işaretin kenarı da kapsayıcının içinde.
    const edge = pitchPercent(-MARKER_SIZE / 2, -MARKER_SIZE / 2);
    expect(edge.left).toBeGreaterThan(0);
    expect(edge.top).toBeGreaterThan(0);
  });

  it("saha 2 kale, 2 kale alanı, 2 ceza sahası, 2 penaltı noktası, 4 korner yayı ve santra noktası içerir", () => {
    const markings = pitchMarkings();
    expect(markings.ends).toHaveLength(2);
    expect(markings.cornerArcs).toHaveLength(4);
    expect(markings.centerSpot).toEqual({ cx: 55.5, cy: 37 });
    const [home, away] = markings.ends;
    // Kaleler saha dışında, 7,32 m genişlikte; penaltı noktaları kale çizgisinden 11 m.
    expect(home!.goal.x + home!.goal.width).toBeCloseTo(3, 10);
    expect(away!.goal.x).toBeCloseTo(108, 10);
    expect(home!.goal.height).toBeCloseTo(7.32, 10);
    expect(home!.penaltySpot.cx).toBeCloseTo(14, 10);
    expect(away!.penaltySpot.cx).toBeCloseTo(97, 10);
    expect(home!.goalArea).toMatchObject({ width: 5.5, height: 18.32 });
    expect(home!.penaltyArea).toMatchObject({ width: 16.5, height: 40.32 });
  });

  it("işaret renkleri kitColors çıktısıyla eşleşir; kaleciler kendi renginde", () => {
    const script = scriptFor(1);
    const kits = kitColors(script.home, script.away);
    const colors = markerColors(script);
    for (const player of script.players) {
      const expected = player.role === "GK"
        ? (player.side === "home" ? kits.homeGoalkeeper : kits.awayGoalkeeper)
        : kits[player.side];
      expect(playerMarkerColors(colors, player)).toEqual({ background: expected.color, text: expected.numberColor });
    }
  });

  it("numara yazısı ile işaret zemini arası kontrast ≥ 4.5:1 (her renk için)", () => {
    const palette = ["#ffffff", "#000000", "#0b3d2e", "#1f7a4e", "#a6ff4d", "#d4af37", "#c9d1d9", "#808080",
      "#777777", "#ff0000", "#0000ff", "#ffff00", "#00a3e0", "#7a1f3d", "#ff7f00", "#5c5c5c"];
    for (const home of palette) {
      for (const away of palette) {
        const colors = markerColors({
          home: { name: "A", shortName: "AAA", primaryColor: home, secondaryColor: away },
          away: { name: "B", shortName: "BBB", primaryColor: away, secondaryColor: home },
        });
        for (const { background, text } of Object.values(colors)) {
          expect(contrastRatio(background, text)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });

  it("top konumu 3D sahneyle aynı fonksiyonlardan gelir (gol sahnesi ?? stagedBallAt)", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const script = scriptFor(seed);
      const track = createBallTracker(script);
      const goals = prepareGoalStaging(script);
      for (let position = 0; position < script.durationMs; position += script.durationMs / 40) {
        const action = actionAt(script, position);
        const motion = positionsAt(script, position);
        const expected = stagedGoalAt(goals, position)?.ball
          ?? stagedBallAt(script, action, position, motion.ball, ballRelease(script, action, true));
        expect(track(position).ball).toEqual(expected);
      }
    }
  });

  it("top bir işaretin üstüne düşerse numarayı kapatmaz: işaretin önüne itilir", () => {
    const players = [{ x: 50, y: 30, facing: 0 }, { x: 60, y: 40, facing: Math.PI }];
    const clearance = MARKER_SIZE / 2 + BALL_SIZE * 0.35;
    for (const ball of [{ x: 50, y: 30, z: 0 }, { x: 50.4, y: 30.2, z: 0 }, { x: 59.8, y: 40, z: 0 }]) {
      const drawn = ballDisplay(ball, players).ball;
      for (const player of players) {
        expect(Math.hypot(drawn.x - player.x, drawn.y - player.y)).toBeGreaterThanOrEqual(clearance - 1e-9);
      }
    }
    // Tam ortadaysa oyuncunun baktığı yöne (ileri) itilir.
    expect(ballDisplay({ x: 50, y: 30, z: 0 }, players).ball.x).toBeGreaterThan(50);
    // Uzaktaki top yerinde çizilir.
    expect(ballDisplay({ x: 20, y: 20, z: 0 }, players).ball).toEqual({ x: 20, y: 20 });
  });

  it("havadaki top: gölge yerde kalır, top yukarı kayar ve büyür", () => {
    const ground = ballDisplay({ x: 20, y: 20, z: 0 }, []);
    const air = ballDisplay({ x: 20, y: 20, z: 4 }, []);
    expect(ground.airborne).toBe(false);
    expect(air.airborne).toBe(true);
    expect(air.shadow).toEqual({ x: 20, y: 20 });
    expect(air.ball.y).toBeLessThan(20);
    expect(air.scale).toBeGreaterThan(ground.scale);
  });

  it("top sahibi: yerdeki topa 1,5 m içindeki en yakın oyuncu", () => {
    const players = { a: { x: 10, y: 10 }, b: { x: 11, y: 10 } };
    expect(ballHolder({ x: 10.9, y: 10, z: 0 }, players)).toBe("b");
    expect(ballHolder({ x: 30, y: 30, z: 0 }, players)).toBeUndefined();
    expect(ballHolder({ x: 10, y: 10, z: 3 }, players)).toBeUndefined();
  });
});
