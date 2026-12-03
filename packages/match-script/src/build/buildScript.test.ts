import { describe, expect, it } from "vitest";
import { simulateMatch } from "@futballion/engine";
import type { MatchResult } from "@futballion/shared";
import { DEMO_SCRIPT } from "../demo";
import { matchTimeAt, validateScript } from "../timeline";
import { buildScript } from "./buildScript";

const result: MatchResult = {
  homeTeamId: "yildiz",
  awayTeamId: "karakartal",
  homeGoals: 1,
  awayGoals: 2,
  events: [
    { type: "goal", minute: 90, teamId: "karakartal", playerId: "away-11" },
    { type: "goal", minute: 45, teamId: "yildiz", playerId: "home-10" },
    { type: "goal", minute: 45, teamId: "karakartal", playerId: "away-10" },
    { type: "yellow", minute: 47, teamId: "yildiz", playerId: "home-2" },
    { type: "red", minute: 47, teamId: "yildiz", playerId: "home-2" },
    { type: "injury", minute: 48, teamId: "karakartal", playerId: "away-3" },
    ...Array.from({ length: 30 }, (_, i) => ({
      type: "chance" as const, minute: i + 1, teamId: "yildiz",
    })),
  ],
};

const build = (speed = 1, seed = 158) =>
  buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed, { speed, matchId: "canli-mac" });
const withoutSetPiecePreparation = ({ durationMs, actions }: ReturnType<typeof buildScript>) =>
  durationMs - actions.reduce((total, action) => total + (action.setPiecePositions ? action.windupMs ?? 0 : 0), 0);

describe("buildScript", () => {
  it("uzatmayı 120. dakikaya taşır ve penaltı sonucunu vuruştan sonra açar", () => {
    const cup: MatchResult = {
      homeTeamId: "yildiz", awayTeamId: "karakartal", homeGoals: 1, awayGoals: 1, extraTime: true,
      events: [
        { type: "goal", minute: 102, teamId: "yildiz", playerId: "home-10" },
        { type: "goal", minute: 118, teamId: "karakartal", playerId: "away-10" },
      ],
      shootout: { home: 1, away: 0, kicks: [
        { teamId: "yildiz", playerId: "home-10", scored: true },
        { teamId: "karakartal", playerId: "away-10", scored: false },
      ] },
    };
    const script = buildScript(cup, DEMO_SCRIPT, DEMO_SCRIPT.players, 13);
    expect(validateScript(script)).toEqual([]);
    expect(script.actions.find((action) => action.kind === "extra_time")?.minute).toBe(91);
    expect(script.actions.filter((action) => action.kind === "goal").map(({ minute }) => minute)).toEqual([102, 118]);
    const shootout = script.actions.filter(({ kind }) => kind.startsWith("shootout_"));
    expect(shootout.map(({ kind }) => kind)).toEqual([
      "shootout_start", "shootout_kick", "shootout_result", "shootout_kick", "shootout_result",
    ]);
    expect(shootout.filter(({ kind }) => kind === "shootout_kick").every(({ shootout }) => !shootout)).toBe(true);
    expect(shootout.filter(({ shootout }) => shootout).map(({ shootout }) => [shootout?.scored, shootout?.home, shootout?.away]))
      .toEqual([[true, 1, 0], [false, 1, 0]]);
    expect(script.actions.at(-1)).toMatchObject({ kind: "full_time", minute: 120, score: { home: 1, away: 1 } });

    const withoutShootout = buildScript({ ...cup, shootout: undefined }, DEMO_SCRIPT, DEMO_SCRIPT.players, 13);
    expect(withoutShootout.actions.at(-1)?.minute).toBe(120);
    expect(withoutShootout.actions.some(({ kind }) => kind === "shootout_start")).toBe(false);
  });
  it("motorun ürettiği sonuçları doğrudan oynatır", () => {
    const lineup = (side: "home" | "away") => DEMO_SCRIPT.players
      .filter((player) => player.side === side)
      .map(({ id, name, role }) => ({ id, name, position: role, rating: 50 }));
    const home = { id: "yildiz", name: DEMO_SCRIPT.home.name, lineup: lineup("home") };
    const away = { id: "karakartal", name: DEMO_SCRIPT.away.name, lineup: lineup("away") };
    for (const seed of [1, 42, 158]) {
      const simulated = simulateMatch(home, away, seed);
      const script = buildScript(simulated, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
      expect(validateScript(script)).toEqual([]);
      expect(script.actions.at(-1)?.score).toEqual({ home: simulated.homeGoals, away: simulated.awayGoals });
      expect(script.durationMs).toBeGreaterThanOrEqual(180_000);
      expect(withoutSetPiecePreparation(script)).toBeLessThanOrEqual(600_000);
    }
  });

  it("motorun gollerini ve aynı dakikadaki sırasını korur", () => {
    const script = build();
    const goals = script.actions.filter((action) => action.kind === "goal");
    expect(goals).toHaveLength(result.homeGoals + result.awayGoals);
    expect(goals.map(({ actor, score }) => [actor, score])).toEqual([
      ["home-10", { home: 1, away: 0 }],
      ["away-10", { home: 1, away: 1 }],
      ["away-11", { home: 1, away: 2 }],
    ]);
    let score = { home: 0, away: 0 };
    for (const action of script.actions) {
      if (action.kind === "goal" && action.side) {
        score = { ...score, [action.side]: score[action.side] + 1 };
      }
      expect(action.score).toEqual(score);
    }
  });

  it("90 dakikada yalnız sakatlık çıkışı için ara verir ve top yolunu korur", () => {
    const script = build();
    expect(validateScript(script)).toEqual([]);
    expect(script.matchId).toBe("canli-mac");
    expect(script.durationMs).toBeGreaterThanOrEqual(3 * 60_000);
    expect(withoutSetPiecePreparation(script)).toBeLessThanOrEqual(11 * 60_000);
    expect(script.actions[0]?.kind).toBe("kickoff");
    expect(script.actions.at(-1)?.kind).toBe("full_time");
    let end = 0;
    let ball = script.actions[0]?.ball?.from;
    for (const action of script.actions) {
      expect(action.t).toBeCloseTo(end);
      end = action.t + action.duration + (action.kind === "injury" && action.actor ? 14_000 : 0);
      if (!action.ball) continue;
      if (action.kind !== "kickoff" && !action.setPiecePositions) {
        expect(action.ball.from).toEqual(ball);
      }
      ball = action.ball.to;
    }
    expect(end).toBeCloseTo(script.durationMs);
    expect(script.actions.some((action) => action.kind === "interception")).toBe(true);
  });

  it("sakin dakikaları en çok 2000 ms içinde bir veya iki sessiz hareketle oynatır", () => {
    const script = build();
    const quietMinutes = new Set(script.actions.filter((action) => !action.highlight && !action.restart).map((action) => action.minute));
    expect(quietMinutes.size).toBeGreaterThan(0);
    for (const minute of quietMinutes) {
      const actions = script.actions.filter((action) => action.minute === minute);
      expect(actions.length).toBeGreaterThanOrEqual(1);
      expect(actions.length).toBeLessThanOrEqual(2);
      expect(actions.reduce((total, action) => total + action.duration, 0)).toBeLessThanOrEqual(2000);
      for (const action of actions) {
        expect(action).toMatchObject({ highlight: false, commentary: "", ball: expect.any(Object) });
        expect(["pass", "dribble"]).toContain(action.kind);
      }
    }
  });

  it("topun uçuş süresini pas, orta ve şut hızlarından hesaplar", () => {
    const events: MatchResult["events"] = [
      ...result.events,
      { type: "chance", minute: 1, teamId: "karakartal", playerId: "away-11" },
      { type: "corner", minute: 69, teamId: "yildiz", playerId: "home-7" },
      { type: "chance", minute: 69, teamId: "yildiz", playerId: "home-10", setPiece: "corner" },
    ];
    const { actions } = buildScript({ ...result, events }, DEMO_SCRIPT, DEMO_SCRIPT.players, 158);
    const speeds = { pass: [12, 18], long_ball: [18, 22], corner: [18, 22],
      dribble: [5, 7], shot: [24, 32], header: [24, 32] };
    for (const [kind, [min, max]] of Object.entries(speeds)) {
      const moves = actions.filter((action) => action.highlight && action.kind === kind && action.ball);
      expect(moves.length, kind).toBeGreaterThan(0);
      for (const { ball, duration, windupMs = 0 } of moves) {
        const stop = ball!.shot?.stop;
        const crossing = ball!.shot?.crossing;
        const distance = stop && crossing
          ? Math.hypot(crossing.x - ball!.from.x, crossing.y - ball!.from.y) + Math.hypot(stop.x - crossing.x, stop.y - crossing.y)
          : Math.hypot(ball!.to.x - ball!.from.x, ball!.to.y - ball!.from.y);
        const speed = 1000 * distance / (duration - windupMs);
        expect(speed).toBeGreaterThanOrEqual(min!);
        expect(speed).toBeLessThanOrEqual(max!);
        if (kind === "long_ball" || kind === "corner") expect(ball!.height).toBeGreaterThan(0);
      }
    }
    const corner = actions.findIndex((action) => action.kind === "corner" && action.minute === 69);
    expect(actions[corner]?.commentary).toBe("Korner");
    expect(actions[corner + 1]).toMatchObject({ kind: "header", actor: actions[corner]?.target });
  });

  it("tek başına gelen kornerleri ve golle eşleşen korneri birer kez oynatır", () => {
    const events = [
      { type: "corner", minute: 10, teamId: "yildiz", zone: { band: 5, lane: 0 } },
      { type: "corner", minute: 11, teamId: "karakartal", zone: { band: 5, lane: 0 } },
      { type: "goal", minute: 11, teamId: "karakartal", setPiece: "corner", playerId: "away-10" },
      { type: "chance", minute: 12, teamId: "yildiz", setPiece: "corner", zone: { band: 5, lane: 4 } },
    ] as const;
    const { actions } = buildScript({
      ...result, homeGoals: 0, awayGoals: 1, events: [...events],
    }, DEMO_SCRIPT, DEMO_SCRIPT.players, 158);
    expect(actions.filter(({ kind }) => kind === "corner").slice(0, 3).map(({ minute, ball }) => [minute, ball?.from]))
      .toEqual([[10, { x: 104.65, y: 0.35 }], [11, { x: 105 - 104.65, y: 67.65 }], [12, { x: 104.65, y: 67.65 }]]);
  });

  it("önemli anda saniyeleri gerçek hızda gösterir, saat geri gitmez", () => {
    const script = build();
    const celebration = script.actions.find((action) => action.kind === "celebration")!;
    expect(celebration.duration).toBe(6000);
    const start = matchTimeAt(script, celebration.t);
    expect(matchTimeAt(script, celebration.t + 1000)).toEqual({ ...start, second: start.second + 1 });
    let last = 0;
    for (let ms = 0; ms <= script.durationMs; ms += 100) {
      const { minute, second } = matchTimeAt(script, ms);
      const time = minute * 60 + second;
      expect(time).toBeGreaterThanOrEqual(last);
      last = time;
    }
  });

  it("kart ve sakatlıkları işler, oyuncuları sonraki eylemlerden çıkarır", () => {
    const { actions } = build();
    const red = actions.findIndex((action) => action.kind === "red_card");
    const injury = actions.findIndex((action) => action.kind === "injury");
    expect(actions.slice(red - 2, red + 1).map((action) => action.kind))
      .toEqual(["foul", "yellow_card", "red_card"]);
    expect(actions[red]?.actor).toBe("home-2");
    expect(actions[injury]?.actor).toBe("away-3");
    for (const index of [red, injury]) {
      const id = actions[index]?.actor;
      expect(actions.slice(index + 1).some((action) => action.actor === id || action.target === id)).toBe(false);
    }
  });

  it("46. dakikadaki oyuncu değişikliklerini sekiz saniyelik devre arasına sığdırır", () => {
    const events: MatchResult["events"] = [
      ...result.events,
      { type: "substitution", minute: 46, teamId: "yildiz", playerId: "home-4", replacementId: "home-12" },
      { type: "substitution", minute: 46, teamId: "karakartal", playerId: "away-4", replacementId: "away-12" },
    ];
    const { actions } = buildScript({ ...result, events }, DEMO_SCRIPT, DEMO_SCRIPT.players, 158);
    const halfIndex = actions.findIndex(({ kind }) => kind === "half_time");
    const [half, firstChange, secondChange, prep, kickoff] = actions.slice(halfIndex, halfIndex + 5);
    expect([half?.kind, firstChange?.kind, secondChange?.kind, prep?.restart, kickoff?.kind])
      .toEqual(["half_time", "substitution", "substitution", "half_time", "kickoff"]);
    expect(kickoff!.t - half!.t).toBeCloseTo(8000);
  });

  it("aynı tohumla aynı senaryoyu üretir ve hız yalnızca süreyi değiştirir", () => {
    const normal = build();
    expect(build()).toEqual(normal);
    expect(build(1, 159).actions).not.toEqual(normal.actions);
    expect(build(2)).toEqual({
      ...normal,
      speed: 2,
      durationMs: normal.durationMs / 2,
      actions: normal.actions.map((action) => ({
        ...action, t: action.t / 2, duration: action.duration / 2,
        ...(action.flightMs !== undefined && { flightMs: action.flightMs / 2 }),
        ...(action.windupMs !== undefined && { windupMs: action.windupMs / 2 }),
      })),
    });
    expect(() => build(0)).toThrow(RangeError);
  });
});
