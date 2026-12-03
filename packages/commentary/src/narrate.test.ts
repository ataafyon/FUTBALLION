import { buildScript, DEMO_SCRIPT, validateScript } from "@futballion/match-script";
import type { MatchResult } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { narrateScript } from "./narrate";

it("uzatmayı, penaltılardaki ara skoru ve kazananı anlatır", () => {
  const result: MatchResult = {
    homeTeamId: "home", awayTeamId: "away", homeGoals: 0, awayGoals: 0, extraTime: true, events: [],
    playerNames: { missing: "Kurgusal Kaleci" },
    shootout: { home: 0, away: 1, kicks: [
      { teamId: "home", playerId: "missing", scored: false },
      { teamId: "away", playerId: "away-10", scored: true },
    ] },
  };
  const script = narrateScript(buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, 12), 12);
  expect(script.actions.find(({ kind }) => kind === "extra_time")?.commentary).toContain("Uzatma başladı");
  expect(script.actions.filter(({ kind }) => kind === "shootout_result").map(({ commentary }) => commentary)).toEqual([
    "Kurgusal Kaleci kaçırdı! Penaltılarda 0–0.",
    DEMO_SCRIPT.players.find(({ id }) => id === "away-10")?.name + " golü attı! Penaltılarda 0–1.",
  ]);
  expect(script.actions.at(-1)?.commentary).toBe(DEMO_SCRIPT.away.name + ", penaltılarda kazandı! 0–1.");
});

describe("narrateScript", () => {
  const narrated = narrateScript(DEMO_SCRIPT, 42);
  const highlights = narrated.actions.filter(({ highlight }) => highlight);

  it("sakin eylemlere dokunmaz, önemli anlara boş olmayan cümle yazar", () => {
    expect(validateScript(narrated)).toEqual([]);
    narrated.actions.forEach((action, index) => {
      if (!action.highlight) expect(action).toBe(DEMO_SCRIPT.actions[index]);
    });
  });

  it("aktörü olan anda oyuncunun adını kullanır", () => {
    const names = new Map(DEMO_SCRIPT.players.map(({ id, name }) => [id, name]));
    for (const action of highlights.filter(({ actor, kind }) => actor && kind !== "goal")) {
      expect(action.commentary).toContain(names.get(action.actor!)!);
    }
  });

  it("gol cümlesi dakika, golcü ve yeni skoru içerir", () => {
    const goal = highlights.find(({ kind }) => kind === "goal")!;
    const scorer = DEMO_SCRIPT.players.find(({ id }) => id === goal.actor)!.name;
    expect(goal.commentary).toBe(`GOOOL! ${goal.minute}' ${scorer}! Skor ${goal.score.home}-${goal.score.away} oldu.`);
  });

  it("art arda aynı cümle yok; aynı seed aynı sonuç, farklı seed farklı seçim", () => {
    for (let i = 1; i < highlights.length; i++) expect(highlights[i]!.commentary).not.toBe(highlights[i - 1]!.commentary);
    expect(narrateScript(DEMO_SCRIPT, 42)).toEqual(narrated);
    const other = narrateScript(DEMO_SCRIPT, 7).actions.map(({ commentary }) => commentary);
    expect(other).not.toEqual(narrated.actions.map(({ commentary }) => commentary));
  });
});

describe("narrateScript tam maçta", () => {
  const result: MatchResult = {
    homeTeamId: "yildiz",
    awayTeamId: "karakartal",
    homeGoals: 2,
    awayGoals: 2,
    events: [
      { type: "goal", minute: 3, teamId: "karakartal", playerId: "away-10" },
      { type: "chance", minute: 12, teamId: "yildiz", playerId: "home-9" },
      { type: "chance", minute: 18, teamId: "yildiz", playerId: "home-9" },
      { type: "yellow", minute: 22, teamId: "yildiz", playerId: "home-4" },
      { type: "corner", minute: 30, teamId: "yildiz", playerId: "home-7" },
      { type: "chance", minute: 30, teamId: "yildiz", playerId: "home-5", setPiece: "corner" },
      { type: "corner", minute: 33, teamId: "yildiz", playerId: "home-7" },
      { type: "goal", minute: 40, teamId: "yildiz", playerId: "home-9" },
      { type: "chance", minute: 52, teamId: "karakartal", playerId: "away-9" },
      { type: "yellow", minute: 60, teamId: "yildiz", playerId: "home-4" },
      { type: "red", minute: 60, teamId: "yildiz", playerId: "home-4" },
      { type: "goal", minute: 70, teamId: "yildiz", playerId: "home-9" },
      { type: "goal", minute: 89, teamId: "karakartal", playerId: "away-11" },
    ],
  };
  const script = narrateScript(buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, 11, { matchId: "tam" }), 11);
  const highlights = script.actions.filter(({ highlight }) => highlight);
  const line = (kind: string) => highlights.filter((action) => action.kind === kind).map(({ commentary }) => commentary);

  it("geçerli kalır ve cümleler çeşitlidir", () => {
    expect(validateScript(script)).toEqual([]);
    const distinct = new Set(highlights.map(({ commentary }) => commentary));
    expect(distinct.size / highlights.length).toBeGreaterThan(0.8);
  });

  it("golün hikâyesini sevinçte anlatır", () => {
    const celebrations = line("celebration");
    expect(celebrations.some((text) => /ikinci|geri dönüş|beraberliği|öne geçirdi/u.test(text))).toBe(true);
    expect(celebrations.some((text) => text.includes("Skor Yıldızspor"))).toBe(true);
  });

  it("ikinci sarıyı ve eksik kalan takımı söyler", () => {
    expect(line("red_card")[0]).toMatch(/ikinci sarı|İkinci sarı/u);
  });

  it("maç sonunda sonucu, golcüleri ve şutları özetler", () => {
    const [summary] = line("full_time");
    expect(summary).toMatch(/2-2/u);
    expect(summary).toContain("golleri:");
    expect(summary).toContain("Şutlar:");
  });

  it("kale vuruşunu frikik diye anlatmaz", () => {
    const goalKicks = highlights.filter((action) => action.kind === "free_kick"
      && DEMO_SCRIPT.players.find(({ id }) => id === action.actor)?.role === "GK");
    for (const action of goalKicks) expect(action.commentary).toMatch(/[Kk]ale/u);
  });
});
