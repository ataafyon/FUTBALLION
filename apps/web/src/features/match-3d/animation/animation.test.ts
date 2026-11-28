import { DEMO_SCRIPT } from "@futballion/match-script";
import type { ActionKind } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { blendPose, impactAt, poseFor } from "./index";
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
