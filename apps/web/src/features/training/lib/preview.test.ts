import { describe, expect, it } from "vitest";
import { STARTING_ATTRIBUTES, type Player } from "@futballion/shared";
import { quickFillSquad } from "../../team-builder/lib/quick-fill";
import { draftToPlayers } from "../../team-builder/lib/to-players";
import {
  ageBand,
  ageBandSummary,
  DEFAULT_SETTINGS,
  formatChange,
  parseSettings,
  previewPlayer,
  previewSquad,
} from "./preview";

function player(id: string, age: number): Player {
  return { ...draftToPlayers(quickFillSquad(1), "c")[0]!, id, age, attributes: { ...STARTING_ATTRIBUTES }, condition: 100 };
}

describe("previewPlayer", () => {
  it("genç oyuncu gelişir, odak grubu daha hızlı gelişir", () => {
    const p = previewPlayer(player("a", 19), { intensity: "medium", focus: "attack" });
    expect(p.overallChange).toBeGreaterThan(0);
    expect(p.focusChange).toBeGreaterThan(p.overallChange);
  });

  it("genç oyuncu yetişkinden hızlı gelişir; 30+ yaş daha yavaş gelişir", () => {
    const settings = { intensity: "medium", focus: "physical" } as const;
    const young = previewPlayer(player("a", 18), settings);
    const adult = previewPlayer(player("b", 25), settings);
    const veteran = previewPlayer(player("c", 32), settings);
    expect(young.focusChange).toBeGreaterThan(adult.focusChange);
    expect(veteran.overallChange).toBeGreaterThan(0);
    expect(veteran.overallChange).toBeLessThan(adult.overallChange);
  });

  it("yüksek yoğunluk daha çok gelişim, daha düşük kondisyon ve daha yüksek risk", () => {
    const low = previewPlayer(player("a", 20), { intensity: "low", focus: "attack" });
    const high = previewPlayer(player("a", 20), { intensity: "high", focus: "attack" });
    expect(high.focusChange).toBeGreaterThan(low.focusChange);
    expect(high.conditionAfter).toBeLessThan(low.conditionAfter);
    expect(high.injuryRisk).toBeGreaterThan(low.injuryRisk);
  });

  it("aynı girdiler aynı önizlemeyi verir", () => {
    const p = player("a", 20);
    expect(previewPlayer(p, DEFAULT_SETTINGS, 3)).toEqual(previewPlayer(p, DEFAULT_SETTINGS, 3));
  });
});

describe("previewSquad ve yaş grupları", () => {
  const squad = draftToPlayers(quickFillSquad(5), "c");

  it("her oyuncu için bir önizleme", () => {
    expect(previewSquad(squad, DEFAULT_SETTINGS)).toHaveLength(squad.length);
  });

  it("yaş gruplarının özeti, sayılar toplamı kadro", () => {
    const summary = ageBandSummary(squad, previewSquad(squad, DEFAULT_SETTINGS));
    expect(summary.reduce((s, b) => s + b.count, 0)).toBe(squad.length);
  });

  it("yaş grubu sınırları", () => {
    expect([17, 21, 22, 29, 30, 34].map(ageBand)).toEqual(["young", "young", "adult", "adult", "veteran", "veteran"]);
  });
});

describe("formatChange", () => {
  it("Türkçe ondalık ve işaret", () => {
    expect(formatChange(1.36)).toBe("+1,4");
    expect(formatChange(-0.34)).toBe("−0,3");
    expect(formatChange(0.02)).toBe("0,0");
  });
});

describe("parseSettings", () => {
  it("geçerli ayarı okur, bozuk veya eksikte varsayılan", () => {
    expect(parseSettings(JSON.stringify({ intensity: "high", focus: "mental" }))).toEqual({ intensity: "high", focus: "mental" });
    expect(parseSettings(JSON.stringify({ intensity: "çok", focus: "mental" }))).toEqual({ intensity: "medium", focus: "mental" });
    expect(parseSettings("bozuk{")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
});
