import { positionsAt } from "@futballion/match-motion";
import { applyCharacterAnimation, characterAnimation } from "../character/animation-controller";
import { NEUTRAL_BODY } from "../character/config";
import { createRig } from "../character/rig";
import { ballRelease, stagedBallAt, stagedBallSpin } from "../../live-match/lib/staging";
import { DEMO_SCRIPT } from "@futballion/match-script";
import type { ActionKind } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { blendPose, impactAt, keeperPose, locomotionPose, poseFor } from "./index";
import type { AnimationKind } from "./index";

const contacts = {
  kickoff: 0.38, pass: 0.42, long_ball: 0.54, tackle: 0.46, interception: 0.4,
  shot: 0.48, header: 0.49, save: 0.43, corner: 0.54, free_kick: 0.5, penalty: 0.52,
} satisfies Partial<Record<ActionKind, number>>;

const kinds: AnimationKind[] = [
  ...Object.keys(contacts) as (keyof typeof contacts)[],
  "idle", "walk", "run", "dribble", "miss", "goal", "celebration", "foul", "foul_committed",
  "yellow_card", "red_card", "show_card", "penalty_missed", "offside", "injury",
  "substitution", "half_time", "full_time",
];

describe("maç animasyonları", () => {
  it.each(kinds)("%s hareketinin açıları makul sınırlar içinde", (kind) => {
    for (const speed of [0, 0.5, 1]) {
      for (let step = 0; step <= 40; step++) {
        const pose = poseFor(kind, step / 40, speed);
        expect(Object.keys(pose)).toHaveLength(10);
        expect(Object.values(pose).every((angle) => Math.abs(angle) <= Math.PI)).toBe(true);
        expect(Math.min(pose.kneeL, pose.kneeR, pose.elbowL, pose.elbowR)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it.each(Object.entries(contacts))("%s için top teması %s anında", (kind, expected) => {
    expect(impactAt(kind as keyof typeof contacts)).toBe(expected);
  });

  it("şut temasında vuruş dizi açılır ve bacak vuruşu takip eder", () => {
    const impact = impactAt("shot")!;
    const before = poseFor("shot", impact * 0.65, 1);
    const contact = poseFor("shot", impact, 1);
    const follow = poseFor("shot", impact + (1 - impact) * 0.42, 1);
    expect(before.hipR).toBeLessThan(0);
    expect(contact.kneeR).toBeLessThan(0.1);
    expect(contact.hipR).toBeGreaterThan(0);
    expect(follow.hipR).toBeGreaterThan(contact.hipR);
  });

  it("örnek senaryodaki hareketleri başlangıç ve temas anında örnekler", () => {
    for (const { kind, t, duration } of DEMO_SCRIPT.actions) {
      expect(poseFor(kind, 0, 1)).toBeDefined();
      if (!(kind in contacts)) {
        expect(impactAt(kind)).toBeNull();
        continue;
      }
      const impact = impactAt(kind)!;
      const contactTime = t + duration * impact;
      const atContact = poseFor(kind, (contactTime - t) / duration, 1);
      const contact = poseFor(kind, impact, 1);
      Object.values(atContact).forEach((angle, index) => {
        expect(angle).toBeCloseTo(Object.values(contact)[index]!, 10);
      });
      expect(atContact).not.toEqual(poseFor(kind, 0, 1));
    }
  });

  it.each(["walk", "run", "dribble"] as const)("%s döngüsü kesintisiz kapanır ve hıza tepki verir", (kind) => {
    expect(poseFor(kind, 0, 1)).toEqual(poseFor(kind, 1, 1));
    expect(poseFor(kind, 0.9999, 1).hipL).toBeCloseTo(poseFor(kind, 0, 1).hipL, 2);
    expect(poseFor(kind, 0.25, 1).hipL).toBeCloseTo(-poseFor(kind, 0.75, 1).hipL);
    expect(poseFor(kind, 0.25, 0.5).hipL).toBeLessThan(poseFor(kind, 0.25, 1).hipL);
    expect(poseFor(kind, 0.25, 0)).toEqual(poseFor("idle", 0, 0));
  });

  it("düşen oyuncu yerde kalır ve hakem kartı kaldırır", () => {
    const fallen = poseFor("foul", 0.68, 0);
    expect(Math.abs(fallen.torsoLean)).toBeGreaterThan(1.4);
    expect(poseFor("injury", 1, 0)).toEqual(fallen);
    expect(poseFor("foul", 1, 0)).toEqual(fallen);
    expect(poseFor("show_card", 0.5, 0).shoulderR).toBeGreaterThan(2.5);
    expect(poseFor("yellow_card", 0.5, 0).shoulderR).toBe(0);
  });

  it("pozları karıştırır ve ağırlığı 0..1 aralığına sınırlar", () => {
    const a = poseFor("idle", 0, 0);
    const b = poseFor("header", 0.49, 0);
    expect(blendPose(a, b, -1)).toEqual(a);
    expect(blendPose(a, b, 2)).toEqual(b);
    expect(blendPose(a, b, 0.5).headTilt).toBeCloseTo((a.headTilt + b.headTilt) / 2);
  });
});

describe("hareket ve temas", () => {
  it("mesafe, oyuncu fazı ve hızla adımı karıştırır", () => {
    const walk = locomotionPose(0.65, 1.5);
    expect(locomotionPose(0.65 + 2.65, 1.5).hipL).toBeCloseTo(walk.hipL);
    expect(locomotionPose(0.65, 1.5, 0.5).hipL).toBeCloseTo(-walk.hipL);
    expect(locomotionPose(0.65, 3.5).hipL).toBeGreaterThan(walk.hipL);
    expect(locomotionPose(0.65, 7.5).hipL).toBeGreaterThan(locomotionPose(0.65, 3.5).hipL);
  });

  it("vuruş öncesi bacağı geri alır, temas karesinde top ayrılır ve pas frenler", () => {
    const action = DEMO_SCRIPT.actions.find(({ kind }) => kind === "pass")!;
    const release = ballRelease(DEMO_SCRIPT, action)!;
    const at = (time: number) => stagedBallAt(DEMO_SCRIPT, action, time, positionsAt(DEMO_SCRIPT, time).ball, release);
    const preparation = release.ms - 115;
    const player = positionsAt(DEMO_SCRIPT, preparation).players[action.actor!]!;
    const { bones } = createRig();
    applyCharacterAnimation(bones, NEUTRAL_BODY, characterAnimation(player, preparation, action));
    expect(bones.thigh_r.rotation.x).toBeGreaterThan(0);
    expect(at(release.ms)).toEqual(release.contact);
    expect(at(release.ms + 1)).not.toEqual(release.contact);
    const flight = action.t + action.duration - release.ms;
    const distance = (a: number, b: number) => {
      const start = at(release.ms + a * flight);
      const end = at(release.ms + b * flight);
      return Math.hypot(end.x - start.x, end.y - start.y);
    };
    expect(distance(0.7, 0.9)).toBeLessThan(distance(0.1, 0.3));
  });

  it("havada topu döndürür ve kafa vuruşunu zıplama zirvesine denk getirir", () => {
    const action = DEMO_SCRIPT.actions.find(({ kind }) => kind === "header")!;
    const release = ballRelease(DEMO_SCRIPT, action, true)!;
    const { bones } = createRig();
    const player = positionsAt(DEMO_SCRIPT, release.ms).players[action.actor!]!;
    applyCharacterAnimation(bones, NEUTRAL_BODY, characterAnimation(player, release.ms, action));
    expect(bones.root.position.y).toBeGreaterThan(0.4);
    expect(release.contact.z).toBeGreaterThan(ballRelease(DEMO_SCRIPT, action)!.contact.z);
    expect(stagedBallSpin(action, release.ms, release)).toEqual({ x: 0, y: 0, z: 0 });
    expect(stagedBallSpin(action, release.ms + 100, release).y).toBeGreaterThan(0);
  });

  it("kalecinin uzanma yönünü ve topu tutma pozunu ayırır", () => {
    expect(keeperPose(0.43, 1, false).shoulderL).toBeLessThan(keeperPose(0.43, -1, false).shoulderL);
    expect(keeperPose(0.76, 1, true).elbowL).toBeGreaterThan(keeperPose(0.76, 1, false).elbowL);
  });
});
