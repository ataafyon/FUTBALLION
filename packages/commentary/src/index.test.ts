import type { MatchResult } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { commentate } from "./index";

const options = {
  homeName: "Poyraz Gücü",
  awayName: "Kuzey Yelken",
  playerNames: { efe: "Efe Kaya", mert: "Mert Demir", can: "Can Sarı" },
  seed: 78,
};

const result: MatchResult = {
  homeTeamId: "home",
  awayTeamId: "away",
  homeGoals: 1,
  awayGoals: 2,
  events: [
    { minute: 81, type: "injury", teamId: "home", playerId: "can" },
    { minute: 45, type: "goal", teamId: "home", playerId: "efe" },
    { minute: 60, type: "chance", teamId: "away" },
    { minute: 45, type: "goal", teamId: "away" },
    { minute: 67, type: "yellow", teamId: "away", playerId: "mert" },
    { minute: 90, type: "red", teamId: "away", playerId: "toString" },
    { minute: 90, type: "goal", teamId: "away", playerId: "missing" },
  ],
};

describe("commentate", () => {
  it("tüm olayları sırayla anlatır ve devre arası ile maç sonunu ilgili olaylardan sonra ekler", () => {
    const lines = commentate(result, options);

    expect(lines.map(({ minute, kind }) => [minute, kind])).toEqual([
      [0, "kickoff"], [45, "goal"], [45, "goal"], [45, "halftime"],
      [60, "chance"], [67, "yellow"], [81, "injury"], [90, "red"],
      [90, "goal"], [90, "fulltime"],
    ]);
    expect(lines.every(({ minute, text }) => text.startsWith(`${minute}' `))).toBe(true);
    expect(result.events[0]?.minute).toBe(81);
  });

  it("her golün ardından skoru ev sahibi ve deplasman sırasıyla gösterir", () => {
    const lines = commentate(result, options);

    expect(lines.filter(({ kind }) => kind === "goal").map(({ text }) => text))
      .toEqual([
        expect.stringContaining("Poyraz Gücü 1-0 Kuzey Yelken"),
        expect.stringContaining("Poyraz Gücü 1-1 Kuzey Yelken"),
        expect.stringContaining("Poyraz Gücü 1-2 Kuzey Yelken"),
      ]);
    expect(lines.find(({ kind }) => kind === "halftime")?.text).toContain("1-1");
    expect(lines.at(-1)?.text).toContain("1-2");
  });

  it("oyuncu adlarını kullanır ve adı bilinmeyen oyuncuları Türkçe anlatır", () => {
    const texts = commentate(result, options).map(({ text }) => text).join("\n");

    for (const name of Object.values(options.playerNames)) expect(texts).toContain(name);
    expect(texts).toMatch(/[Bb]ir oyuncu/);
    expect(texts).not.toContain("undefined");
  });

  it("adı bilinmeyen oyuncuyu cümle ortasında küçük, cümle başında büyük harfle yazar", () => {
    const texts = Array.from({ length: 60 }, (_, seed) => commentate({
      homeTeamId: "home", awayTeamId: "away", homeGoals: 0, awayGoals: 0,
      events: [
        { minute: 10, type: "yellow", teamId: "home" },
        { minute: 20, type: "corner", teamId: "away" },
      ],
    }, { ...options, seed }).map(({ text }) => text)).flat();

    expect(texts).toContain("10' Hakem sarı kartını bir oyuncu için çıkardı.");
    expect(texts).toContain("10' Bir oyuncu sarı kart gördü.");
    expect(texts.filter((text) => /[^.!?] Bir oyuncu/.test(text.replace(/^\d+' /, "")))).toEqual([]);
    expect(texts.filter((text) => /^\d+' bir oyuncu/.test(text))).toEqual([]);
  });

  it("aynı seed ile aynı anlatımı üretir ve her olay türüne en az altı farklı anlatım verir", () => {
    expect(commentate(result, options)).toEqual(commentate(result, options));

    const variants = Array.from({ length: 150 }, (_, seed) => commentate(result, { ...options, seed }));
    for (const kind of ["goal", "chance", "yellow", "red", "injury"]) {
      const texts = variants.map((lines) => lines.find((line) => line.kind === kind)?.text);
      expect(new Set(texts).size).toBeGreaterThanOrEqual(6);
    }
  });

  it("değişiklikte çıkan ve giren oyuncuyu Türkçe anlatır", () => {
    const events: MatchResult["events"] = [
      { minute: 60, type: "substitution", teamId: "home", playerId: "efe", replacementId: "can" },
      { minute: 75, type: "substitution", teamId: "away", playerId: "mert", replacementId: "toString" },
    ];
    const lines = commentate({ ...result, events }, options).filter(({ kind }) => kind === "substitution");

    expect(lines.map(({ minute }) => minute)).toEqual([60, 75]);
    expect(lines[0]?.text).toContain("Efe Kaya");
    expect(lines[0]?.text).toContain("Can Sarı");
    expect(lines[1]?.text).toContain("Mert Demir");
    expect(lines[1]?.text).toContain("bir yedek oyuncu");
  });

  it("olay olmayan maçta başlangıç, devre arası ve maç sonunu üretir", () => {
    const lines = commentate({ ...result, homeGoals: 0, awayGoals: 0, events: [] }, options);

    expect(lines.map(({ minute }) => minute)).toEqual([0, 45, 90]);
    expect(lines[1]?.text).toContain("0-0");
    expect(lines[2]?.text).toContain("0-0");
  });
});
