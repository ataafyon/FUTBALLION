import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
import { actionAt, buildScript, DEMO_SCRIPT, PLAYER_ACCELERATION } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { impactAt, locomotionPose, poseFor } from "../../match-3d/animation";
import { audioActionAt } from "../../match-3d/audio/timing";
import { matchFrame } from "./clock";
import { ballRelease, playerAnimation, playerPose, stagedBallAt } from "./staging";

describe("canlı 3D maç", () => {
  it("altyazı, ses ve aktörün animasyonu aynı anda aynı eyleme geçer", () => {
    for (const action of DEMO_SCRIPT.actions) {
      const before = matchFrame(DEMO_SCRIPT, action.t - 0.01);
      expect(before.action).not.toBe(action);
      expect(audioActionAt(DEMO_SCRIPT, action.t - 0.01)).not.toBe(action);
      const frame = matchFrame(DEMO_SCRIPT, action.t);
      expect(frame.subtitles.at(-1)).toBe(action);
      expect(audioActionAt(DEMO_SCRIPT, action.t)).toBe(frame.action);
      for (const player of DEMO_SCRIPT.players) {
        expect(playerAnimation(frame.action, action.t, player.id)).toBe(
          player.id === action.actor ? frame.action : undefined,
        );
      }
    }
  });

  it("topu temas pozuna kadar tutar ve senaryodaki hedefe gönderir", () => {
    const script = DEMO_SCRIPT;
    const action = script.actions.find((item) => item.kind === "long_ball")!;
    const release = ballRelease(script, action)!;
    const impact = impactAt(action.kind)!;
    const ballAt = (ms: number) => stagedBallAt(script, action, ms, positionsAt(script, ms).ball, release);
    expect(release.ms).toBe(action.t + impact * action.duration);
    const player = positionsAt(script, release.ms).players[action.actor!]!;
    expect(playerPose(action, release.ms, player, action).hipR).toBeCloseTo(-poseFor(action.kind, impact, 0).hipR);
    expect(ballAt(release.ms - 1)).toEqual(release.contact);
    expect(ballAt(release.ms)).toEqual(release.contact);
    expect(ballAt(release.ms + 1)).not.toEqual(release.contact);
    expect(ballAt(action.t + action.duration)).toEqual({ ...action.ball!.to, z: 0 });
  });

  it("eylem bitince aktörün eylem animasyonunu sonlandırır", () => {
    const action = DEMO_SCRIPT.actions[0];
    expect(playerAnimation(action, action.t + action.duration, action.actor!)).toBeUndefined();
  });

  it("kafa vuruşunda top baş hizasında ve temas karesinde ayrılır", () => {
    const action = DEMO_SCRIPT.actions.find((item) => item.kind === "header")!;
    const release = ballRelease(DEMO_SCRIPT, action)!;
    expect(release.ms).toBe(action.t + impactAt("header")! * action.duration);
    expect(release.contact.z).toBeGreaterThan(1);
  });
});

const team = (side: "home" | "away") => ({
  id: side, name: side,
  lineup: DEMO_SCRIPT.players.filter((player) => player.side === side)
    .map(({ id, name, role }) => ({ id, name, position: role, rating: 50 })),
});

describe("motor senaryosunda oyuncu pozları", () => {
  it.each([1, 2, 3, 42, 158, 5, 7, 19])("adım fazını ve kaleci tepkisini doğrular (%i)", (seed) => {
    const result = simulateMatch(team("home"), team("away"), seed);
    const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
    const ms = 100;
    const frame = positionsAt(script, ms);
    const [first, second] = Object.values(frame.players).filter((player) => !player.goalkeeper);
    const running = { ...first!, speed: 8, distance: 0 };
    const hipAtZero = playerPose(undefined, ms, running).hipL;
    expect(hipAtZero).not.toBeCloseTo(playerPose(undefined, ms, { ...running, strideOffset: second!.strideOffset }).hipL);

    const hipAfterMetre = playerPose(undefined, ms, { ...running, distance: 1 }).hipL;
    expect(hipAfterMetre).toBeCloseTo(-0.98 * Math.sin(2 * Math.PI * (running.strideOffset + 1 / 2.65)));
    expect(playerPose(undefined, ms + 100, { ...running, distance: 1 }).hipL).toBe(hipAfterMetre);

    const stopping = { ...running, distance: 1 };
    const hipWhileBraking = playerPose(undefined, ms, { ...stopping, speed: PLAYER_ACCELERATION * 0.2 }).hipL;
    const hipNearStop = playerPose(undefined, ms + 100, { ...stopping, speed: PLAYER_ACCELERATION * 0.1 }).hipL;
    const hipStopped = playerPose(undefined, ms + 200, { ...stopping, speed: 0 }).hipL;
    expect(Math.abs(hipNearStop)).toBeGreaterThan(0);
    expect(Math.abs(hipNearStop)).toBeLessThan(Math.abs(hipWhileBraking));
    expect(Math.abs(hipStopped)).toBe(0);

    const shot = script.actions.find((action) => action.kind === "shot" && action.ball &&
      Math.abs(action.ball.to.x - (action.side === "away" ? 0 : 105)) <= 5 &&
      Math.abs(action.ball.to.y - 34) <= 11)!;
    expect(shot).toBeDefined();
    const impact = shot.t + shot.windupMs!;
    const active = actionAt(script, impact);
    expect(active).toBe(shot);
    let sample = ms;
    const movingAt = (time: number) => Object.values(positionsAt(script, time).players)
      .find((player) => !player.goalkeeper && player.speed > PLAYER_ACCELERATION * 0.2);
    let moving = movingAt(sample);
    while (!moving && sample < impact) {
      sample += 100;
      moving = movingAt(sample);
    }
    expect(moving?.distance).toBeGreaterThan(0);
    expect(playerPose(undefined, sample, moving!).hipL)
      .toBeCloseTo(-locomotionPose(moving!.distance, moving!.speed, moving!.strideOffset).hipL);
    const keeper = Object.values(positionsAt(script, impact).players).find((player) => player.threatened)!;
    expect(keeper?.goalkeeper).toBe(true);
    const ready = playerPose(undefined, impact, keeper, active);
    expect(ready).not.toEqual(playerPose(undefined, impact, { ...keeper, threatened: false }, active));
    expect(playerPose(undefined, impact, { ...keeper, diveSide: 1 }, active).shoulderL)
      .toBeLessThan(playerPose(undefined, impact, { ...keeper, diveSide: -1 }, active).shoulderL);
    const sliding = { ...keeper, speed: 3, lateralSpeed: 2 };
    expect(playerPose(undefined, impact, sliding).kneeL)
      .not.toBeCloseTo(playerPose(undefined, impact, { ...sliding, lateralSpeed: 0 }).kneeL);
  });
});
