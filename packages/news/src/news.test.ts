import { describe, expect, it } from "vitest";
import type { MatchEvent, MatchResult } from "@futballion/shared";
import { matchHeadline, matchSummary } from "./news";
import { buildNewsContext, type NewsScenario } from "./scenario";
import { HEADLINE_TEMPLATES, SUMMARY_TEMPLATES } from "./templates";

const HOME = "Şafakspor";
const AWAY = "Poyraz Gücü";

function goal(minute: number, teamId: "ev" | "dep", playerId?: string): MatchEvent {
  return playerId === undefined ? { minute, type: "goal", teamId } : { minute, type: "goal", teamId, playerId };
}

function result(homeGoals: number, awayGoals: number, events: MatchEvent[] = []): MatchResult {
  return { homeTeamId: "ev", awayTeamId: "dep", homeGoals, awayGoals, events };
}

const PLAYERS = { p1: "Kaan Yel", p2: "Deniz Kaya" };

/** Her senaryo için örnek bir maç. */
const SAMPLES: Record<NewsScenario, MatchResult> = {
  hatTrick: result(0, 3, [goal(10, "dep", "p1"), goal(40, "dep", "p1"), goal(70, "dep", "p1")]),
  goalless: result(0, 0),
  lateWinner: result(2, 1, [goal(20, "ev"), goal(50, "dep"), goal(89, "ev")]),
  lateEqualizer: result(1, 1, [goal(30, "ev"), goal(90, "dep")]),
  thrashing: result(0, 4, [goal(5, "dep"), goal(15, "dep"), goal(55, "dep"), goal(80, "dep")]),
  goalFest: result(3, 2, [goal(5, "ev"), goal(15, "dep"), goal(30, "ev"), goal(60, "dep"), goal(70, "ev")]),
  draw: result(1, 1, [goal(10, "ev"), goal(60, "dep")]),
  homeWin: result(2, 1, [goal(10, "ev"), goal(30, "dep"), goal(60, "ev")]),
  awayWin: result(0, 1, [goal(44, "dep")]),
};

const SCENARIOS = Object.keys(SAMPLES) as NewsScenario[];
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 1);

describe("buildNewsContext — senaryo seçimi", () => {
  for (const scenario of SCENARIOS) {
    it(`${scenario} senaryosunu tanır`, () => {
      expect(buildNewsContext(SAMPLES[scenario], HOME, AWAY, PLAYERS).scenario).toBe(scenario);
    });
  }

  it("oyuncu adı bilinmiyorsa hat-trick yerine başka senaryo seçer", () => {
    expect(buildNewsContext(SAMPLES.hatTrick, HOME, AWAY).scenario).toBe("thrashing");
  });

  it("oyuncu kimliği nesnenin hazır alanlarıyla aynıysa adı bilinmiyor sayar", () => {
    const goals = [goal(10, "dep", "constructor"), goal(40, "dep", "constructor"), goal(70, "dep", "constructor")];
    const context = buildNewsContext(result(0, 3, goals), HOME, AWAY, {});
    expect(context.scenario).toBe("thrashing");
    expect(context.scorer).toBe("");
  });

  it("kaybeden takımın hat-trick'i hat-trick haberi olmaz", () => {
    const lost = result(3, 4, [
      goal(1, "ev", "p2"), goal(2, "ev", "p2"), goal(3, "ev", "p2"),
      goal(10, "dep"), goal(20, "dep"), goal(30, "dep"), goal(40, "dep"),
    ]);
    expect(buildNewsContext(lost, HOME, AWAY, PLAYERS).scenario).toBe("goalFest");
  });

  it("son dakika golü kaybeden takımdan gelirse son dakika galibiyeti sayılmaz", () => {
    const late = result(2, 1, [goal(10, "ev"), goal(20, "ev"), goal(88, "dep")]);
    expect(buildNewsContext(late, HOME, AWAY).scenario).toBe("homeWin");
  });

  it("84. dakika golü son dakika sayılmaz, 85. sayılır", () => {
    expect(buildNewsContext(result(1, 0, [goal(84, "ev")]), HOME, AWAY).scenario).toBe("homeWin");
    expect(buildNewsContext(result(1, 0, [goal(85, "ev")]), HOME, AWAY).scenario).toBe("lateWinner");
  });

  it("son dakika beraberliğinde eşitleyen takımı bilir", () => {
    const ctx = buildNewsContext(SAMPLES.lateEqualizer, HOME, AWAY);
    expect(ctx.equalizer).toBe(AWAY);
    expect(ctx.other).toBe(HOME);
    expect(ctx.minute).toBe(90);
  });

  it("kazananı önce yazan skor üretir", () => {
    const ctx = buildNewsContext(SAMPLES.awayWin, HOME, AWAY);
    expect(ctx.winScore).toBe("1-0");
    expect(ctx.score).toBe("0-1");
    expect(ctx.winner).toBe(AWAY);
  });
});

describe("matchHeadline ve matchSummary", () => {
  it("en az 40 başlık şablonu var", () => {
    const count = SCENARIOS.reduce((sum, s) => sum + HEADLINE_TEMPLATES[s].length, 0);
    expect(count).toBeGreaterThanOrEqual(40);
  });

  it("aynı seed aynı metni üretir", () => {
    for (const scenario of SCENARIOS) {
      const r = SAMPLES[scenario];
      expect(matchHeadline(r, HOME, AWAY, 42, PLAYERS)).toBe(matchHeadline(r, HOME, AWAY, 42, PLAYERS));
      expect(matchSummary(r, HOME, AWAY, 42, PLAYERS)).toBe(matchSummary(r, HOME, AWAY, 42, PLAYERS));
    }
  });

  for (const scenario of SCENARIOS) {
    it(`${scenario}: metin o senaryonun şablonlarından gelir ve farklı seed'ler çeşitlilik sağlar`, () => {
      const r = SAMPLES[scenario];
      const ctx = buildNewsContext(r, HOME, AWAY, PLAYERS);
      const allowedHeadlines = new Set(HEADLINE_TEMPLATES[scenario].map((t) => t(ctx)));
      const allowedSummaries = new Set(SUMMARY_TEMPLATES[scenario].map((t) => t(ctx)));
      const seen = new Set<string>();
      for (const seed of SEEDS) {
        const headline = matchHeadline(r, HOME, AWAY, seed, PLAYERS);
        expect(allowedHeadlines.has(headline)).toBe(true);
        expect(allowedSummaries.has(matchSummary(r, HOME, AWAY, seed, PLAYERS))).toBe(true);
        seen.add(headline);
      }
      expect(seen.size).toBeGreaterThanOrEqual(3);
    });
  }

  it("hiçbir şablon boş alan veya 'undefined' bırakmaz", () => {
    for (const scenario of SCENARIOS) {
      const ctx = buildNewsContext(SAMPLES[scenario], HOME, AWAY, PLAYERS);
      for (const template of [...HEADLINE_TEMPLATES[scenario], ...SUMMARY_TEMPLATES[scenario]]) {
        const text = template(ctx);
        expect(text).not.toMatch(/undefined|NaN|\s{2}|^\s|\s$|^'|\s'|,\s*,|\s[,.:!]/);
      }
    }
  });

  it("ardışık seed'ler (1–10) farklı başlıklar üretir", () => {
    for (const scenario of SCENARIOS) {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 10; seed++) {
        seen.add(matchHeadline(SAMPLES[scenario], HOME, AWAY, seed, PLAYERS));
      }
      expect(seen.size).toBeGreaterThanOrEqual(3);
    }
  });

  it("hat-trick haberinde oyuncu adı geçer", () => {
    for (const seed of SEEDS.slice(0, 10)) {
      expect(matchHeadline(SAMPLES.hatTrick, HOME, AWAY, seed, PLAYERS)).toContain("Kaan Yel");
    }
  });

  it("deplasman farkında 'deplasmanda fırtına' şablonu doğru yazılır", () => {
    const ctx = buildNewsContext(SAMPLES.thrashing, HOME, AWAY);
    const texts = HEADLINE_TEMPLATES.thrashing.map((t) => t(ctx));
    expect(texts).toContain("Poyraz Gücü deplasmanda fırtına gibi esti: 4-0!");
    expect(texts).toContain("Poyraz Gücü, Şafakspor'a fark attı: 4-0");
  });

  it("son dakika beraberliğinde ek uyumlu başlık üretir", () => {
    const ctx = buildNewsContext(SAMPLES.lateEqualizer, AWAY, HOME);
    // Ev sahibi Poyraz Gücü, eşitleyen deplasman takımı Şafakspor
    expect(HEADLINE_TEMPLATES.lateEqualizer[0]?.(ctx)).toBe("Son dakika golü Şafakspor'a 1 puan getirdi");
  });
});
