import { positionsAt } from "@futballion/match-motion";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { impactAt, poseFor } from "../../match-3d/animation";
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
    expect(playerPose(action, release.ms, 0).hipR).toBeCloseTo(-poseFor(action.kind, impact, 0).hipR);
    expect(ballAt(release.ms - 1)).toEqual(release.contact);
    expect(ballAt(release.ms)).toEqual(release.contact);
    expect(ballAt(release.ms + 1)).not.toEqual(release.contact);
    expect(ballAt(action.t + action.duration)).toEqual({ ...action.ball!.to, z: 0 });
  });

  it("eylem bitince aktörü koşu veya bekleme pozuna döndürür", () => {
    const action = DEMO_SCRIPT.actions[0];
    expect(playerAnimation(action, action.t + action.duration, action.actor!)).toBeUndefined();
    expect(playerPose(undefined, 150, 3)).not.toEqual(playerPose(undefined, 150, 0));
  });

  it("kafa vuruşunda top baş hizasında ve temas karesinde ayrılır", () => {
    const action = DEMO_SCRIPT.actions.find((item) => item.kind === "header")!;
    const release = ballRelease(DEMO_SCRIPT, action)!;
    expect(release.ms).toBe(action.t + impactAt("header")! * action.duration);
    expect(release.contact.z).toBeGreaterThan(1);
  });
});
