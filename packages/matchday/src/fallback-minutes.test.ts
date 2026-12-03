import type { MatchEvent } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { fallbackMinutes } from "./weekly-cycle";

const events: MatchEvent[] = [
  { minute: 30, type: "red", teamId: "t", playerId: "kirmizi" },
  { minute: 55, type: "injury", teamId: "t", playerId: "sakat" },
  { minute: 55, type: "substitution", teamId: "t", playerId: "sakat", replacementId: "yedek" },
  { minute: 70, type: "substitution", teamId: "t", playerId: "cikan", replacementId: "giren" },
  { minute: 80, type: "substitution", teamId: "t", playerId: "yedek", replacementId: "son" },
];

describe("fallbackMinutes", () => {
  it("ilk 11 için çıkış dakikasını, yoksa 90'ı döner", () => {
    expect(fallbackMinutes("tam", true, events)).toBe(90);
    expect(fallbackMinutes("kirmizi", true, events)).toBe(30);
    expect(fallbackMinutes("sakat", true, events)).toBe(55);
    expect(fallbackMinutes("cikan", true, events)).toBe(70);
  });

  it("yedek için oyuna girdiği dakikadan itibaren sayar", () => {
    expect(fallbackMinutes("giren", false, events)).toBe(20);
    expect(fallbackMinutes("yedek", false, events)).toBe(25);
    expect(fallbackMinutes("son", false, events)).toBe(10);
    expect(fallbackMinutes("oynamayan", false, events)).toBe(0);
  });
});
