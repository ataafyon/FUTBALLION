import { describe, expect, it } from "vitest";
import { moraleRatingModifier, updateMoraleAfterMatch } from "./index";
import type { MatchMoraleContext } from "./index";

const fullMatch: MatchMoraleContext = {
  played: true,
  minutes: 90,
  teamResult: "draw",
  goals: 0,
  captainLeadership: 0,
};

describe("updateMoraleAfterMatch", () => {
  it("takım kazansa ve tecrübeli kaptan olsa bile sürekli yedek kalanın moralini düşürür", () => {
    const match = { ...fullMatch, played: false, minutes: 0, teamResult: "win", captainLeadership: 90 } as const;
    let morale = 50;
    for (let game = 0; game < 5; game++) {
      const next = updateMoraleAfterMatch({ morale }, match);
      expect(next).toBeLessThan(morale);
      morale = next;
    }
  });

  it("galibiyet serisinde düzenli oynayan oyuncunun moralini yükseltir", () => {
    const match = { ...fullMatch, teamResult: "win" } as const;
    let morale = 50;
    for (let game = 0; game < 5; game++) {
      const next = updateMoraleAfterMatch({ morale }, match);
      expect(next).toBeGreaterThan(morale);
      morale = next;
    }
    expect(updateMoraleAfterMatch({ morale: 50 }, { ...fullMatch, teamResult: "loss" }))
      .toBeLessThan(updateMoraleAfterMatch({ morale: 50 }, fullMatch));
  });

  it("oynama süresini ve golleri hesaba katar, oyuncuyu değiştirmez", () => {
    const player = Object.freeze({ morale: 50 });
    expect(updateMoraleAfterMatch(player, { ...fullMatch, minutes: 30 })).toBe(51);
    expect(updateMoraleAfterMatch(player, fullMatch)).toBe(53);
    expect(updateMoraleAfterMatch(player, { ...fullMatch, goals: 2 })).toBe(57);
    expect(player.morale).toBe(50);
  });

  it("liderlik eşiğini geçen tecrübeli kaptanın bonusunu uygular", () => {
    const player = { morale: 50 };
    expect(updateMoraleAfterMatch(player, { ...fullMatch, captainLeadership: 69 })).toBe(53);
    expect(updateMoraleAfterMatch(player, { ...fullMatch, captainLeadership: 70 })).toBe(54);
  });

  it("morali 0 ile 100 arasında tutar", () => {
    expect(updateMoraleAfterMatch({ morale: 99 }, { ...fullMatch, goals: 3 })).toBe(100);
    expect(updateMoraleAfterMatch({ morale: 1 }, {
      ...fullMatch, played: false, minutes: 0, teamResult: "loss",
    })).toBe(0);
  });
});

describe("moraleRatingModifier", () => {
  it.each([
    [-10, 0.95],
    [0, 0.95],
    [25, 0.975],
    [50, 1],
    [75, 1.025],
    [100, 1.05],
    [110, 1.05],
  ])("moral %i için %f çarpanını verir", (morale, expected) => {
    expect(moraleRatingModifier(morale)).toBeCloseTo(expected);
  });
});

describe("bozuk veri", () => {
  it("sayı olmayan moral nötr sayılır, puan çarpanı 1 olur", () => {
    expect(moraleRatingModifier(Number.NaN)).toBeCloseTo(1);
    expect(updateMoraleAfterMatch({ morale: Number.NaN }, fullMatch)).toBe(updateMoraleAfterMatch({ morale: 50 }, fullMatch));
  });

  it("sayı olmayan dakika, gol ve liderlik 0 sayılır", () => {
    const broken = { ...fullMatch, minutes: Number.NaN, goals: Number.NaN, captainLeadership: Number.NaN };
    const zero = { ...fullMatch, minutes: 0, goals: 0, captainLeadership: 0 };
    expect(updateMoraleAfterMatch({ morale: 60 }, broken)).toBe(updateMoraleAfterMatch({ morale: 60 }, zero));
    expect(Number.isFinite(updateMoraleAfterMatch({ morale: 60 }, broken))).toBe(true);
  });
});
