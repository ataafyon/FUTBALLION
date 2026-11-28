import { describe, expect, it } from "vitest";
import { getMatchTiming, liveMatchHref } from "./timing";

const kickoff = Date.parse("2026-11-28T21:00:00+03:00");
const duration = 90 * 60_000;

describe("getMatchTiming", () => {
  it("İstanbul saatiyle 21.00 öncesinde geri sayım gösterir", () => {
    expect(getMatchTiming(kickoff, duration, Date.parse("2026-11-28T17:59:59Z"))).toEqual({
      phase: "scheduled", playbackMs: 0, countdownMs: 1000,
    });
  });

  it("başlama anını ve geç katılan izleyicinin süresini hesaplar", () => {
    expect(getMatchTiming(kickoff, duration, kickoff)).toEqual({
      phase: "live", playbackMs: 0, countdownMs: 0,
    });
    expect(getMatchTiming(kickoff, duration, kickoff + 42 * 60_000 + 123)).toEqual({
      phase: "live", playbackMs: 42 * 60_000 + 123, countdownMs: 0,
    });
  });

  it("bitişte ve sonrasında oynatmayı son kareye sınırlar", () => {
    for (const now of [kickoff + duration, kickoff + duration + 10_000]) {
      expect(getMatchTiming(kickoff, duration, now)).toEqual({
        phase: "finished", playbackMs: duration, countdownMs: 0,
      });
    }
  });
});

describe("liveMatchHref", () => {
  it("yalnızca oynanan maç için güvenli bir yol üretir", () => {
    expect(liveMatchHref("a/b", kickoff, duration, kickoff - 1)).toBeNull();
    expect(liveMatchHref("a/b", kickoff, duration, kickoff)).toBe("/mac/a%2Fb/canli");
    expect(liveMatchHref("a/b", kickoff, duration, kickoff + duration - 1)).toBe("/mac/a%2Fb/canli");
    expect(liveMatchHref("a/b", kickoff, duration, kickoff + duration)).toBeNull();
  });
});
