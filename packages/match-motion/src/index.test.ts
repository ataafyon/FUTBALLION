import { simulateMatch } from "@futballion/engine";
import { buildScript, DEMO_SCRIPT, type MatchScript, type PitchPoint } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { assistantRefereesAt, isHeldSave, isStrike, positionsAt, prepareMotion, refereeAt } from "./index";

const distance = (a: PitchPoint, b: PitchPoint) => Math.hypot(a.x - b.x, a.y - b.y);

describe("positionsAt", () => {
  it("returns the same frame after seeking and clamps playback time", () => {
    const frame = positionsAt(DEMO_SCRIPT, 5700);
    expect(Object.keys(frame.players)).toHaveLength(22);
    positionsAt(DEMO_SCRIPT, 100);
    expect(positionsAt(DEMO_SCRIPT, 5700)).toEqual(frame);
    expect(positionsAt(DEMO_SCRIPT, -1)).toEqual(positionsAt(DEMO_SCRIPT, 0));
    expect(positionsAt(DEMO_SCRIPT, Infinity)).toEqual(positionsAt(DEMO_SCRIPT, DEMO_SCRIPT.durationMs));
  });

  it("follows the authored parabola and waits for the receiver during a gap", () => {
    const cross = DEMO_SCRIPT.actions.find((action) => action.kind === "long_ball")!;
    const { from, to, height } = cross.ball!;
    expect(positionsAt(DEMO_SCRIPT, cross.t).ball).toEqual({ ...from, z: 0 });
    expect(positionsAt(DEMO_SCRIPT, cross.t + cross.duration / 2).ball)
      .toEqual({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: height });
    expect(positionsAt(DEMO_SCRIPT, cross.t + cross.duration).ball).toEqual({ ...to, z: 0 });
    const first = DEMO_SCRIPT.actions[0]!;
    const gap = positionsAt(DEMO_SCRIPT, first.t + first.duration + 375);
    const receiver = gap.players[first.target!]!;
    expect(gap.ball).toEqual({ ...first.ball!.to, z: 0 });
    expect(distance(receiver, gap.ball)).toBeLessThan(distance(positionsAt(DEMO_SCRIPT, first.t + first.duration).players[first.target!]!, gap.ball));
  });

  it("uzaktaki pas alıcısına sahiplik vermeden en yakın oyuncuyu topa koşturur", () => {
    const ball = { x: 65, y: 34 };
    const players = DEMO_SCRIPT.players.slice(1, 4).map((player, i) => ({
      ...player, home: { x: [62, 65, 90][i]!, y: [34, 38, 34][i]! },
    }));
    const action = {
      ...DEMO_SCRIPT.actions[0]!, kind: "pass" as const, t: 0, duration: 150,
      actor: players[0]!.id, target: players[2]!.id,
      ball: { from: players[0]!.home, to: ball, height: 0 },
    };
    const script = { ...DEMO_SCRIPT, players, actions: [action], durationMs: 3000 };
    const loose = positionsAt(script, 150);
    const recovered = positionsAt(script, 2200);
    expect(loose.possessionOwner).toBeUndefined();
    expect(recovered.possessionOwner).toBe(players[0]!.id);
    expect(recovered.ball).toEqual(loose.ball);
    expect(loose.ball).toEqual({ ...ball, z: 0 });
  });

  it("starts the actor and receiver at the action time without teleporting them", () => {
    const action = { ...DEMO_SCRIPT.actions[0]!, t: 600 };
    const script = { ...DEMO_SCRIPT, actions: [action], durationMs: 2200 };
    const before = positionsAt(script, 599);
    const start = positionsAt(script, 600);
    const after = positionsAt(script, 700);
    for (const [id, goal] of [[action.actor!, action.ball!.from], [action.target!, action.ball!.to]] as const) {
      expect(distance(start.players[id]!, before.players[id]!)).toBeLessThanOrEqual(0.008);
      expect(distance(after.players[id]!, goal)).toBeLessThan(distance(start.players[id]!, goal));
    }
  });

  it("keeps every demo player separated and within 8 m/s across frame and action boundaries", () => {
    let previous = positionsAt(DEMO_SCRIPT, 0);
    let maxStep = 0;
    let maxAcceleration = 0;
    let maxTurn = 0;
    let minimumSpacing = Infinity;
    for (let time = 17; time <= DEMO_SCRIPT.durationMs; time += 17) {
      const frame = positionsAt(DEMO_SCRIPT, time);
      const entries = Object.entries(frame.players);
      entries.forEach(([id, player], index) => {
        const last = previous.players[id]!;
        maxStep = Math.max(maxStep, distance(player, last));
        maxAcceleration = Math.max(maxAcceleration, Math.abs(player.speed - last.speed) / 0.017);
        maxTurn = Math.max(maxTurn, Math.abs(player.facing - last.facing));
        expect(player.distance + 1e-8).toBeGreaterThanOrEqual(last.distance + distance(player, last));
        for (let other = 0; other < index; other++)
          minimumSpacing = Math.min(minimumSpacing, distance(player, entries[other]![1]));
      });
      previous = frame;
    }
    expect(maxStep).toBeLessThanOrEqual(8 * 0.017 + 1e-9);
    expect(maxAcceleration).toBeLessThanOrEqual(4 + 1e-9);
    expect(maxTurn).toBeLessThanOrEqual(3 * Math.PI * 0.017 + 1e-9);
    expect(minimumSpacing).toBeGreaterThanOrEqual(0.85 - 1e-8);
  });

  it("moves teammates toward the scorer and moves both teams toward the tunnel at half-time", () => {
    const celebrate = DEMO_SCRIPT.actions.find((action) => action.kind === "celebration")!;
    const start = positionsAt(DEMO_SCRIPT, celebrate.t).players;
    const end = positionsAt(DEMO_SCRIPT, celebrate.t + 2000).players;
    expect(distance(end["home-7"]!, end[celebrate.actor!]!))
      .toBeLessThan(distance(start["home-7"]!, start[celebrate.actor!]!));
    const half = DEMO_SCRIPT.actions.find((action) => action.kind === "half_time")!;
    const before = positionsAt(DEMO_SCRIPT, half.t).players;
    const after = positionsAt(DEMO_SCRIPT, half.t + 1000).players;
    expect(after["home-3"]!.y).toBeLessThan(before["home-3"]!.y);
    expect(after["away-3"]!.y).toBeLessThan(before["away-3"]!.y);
  });

  it("holds the fouled and booked players in place through their incidents", () => {
    for (const kind of ["foul", "yellow_card"]) {
      const action = DEMO_SCRIPT.actions.find((event) => event.kind === kind)!;
      const id = (kind === "foul" ? action.target : action.actor)!;
      expect(distance(
        positionsAt(DEMO_SCRIPT, action.t).players[id]!,
        positionsAt(DEMO_SCRIPT, action.t + action.duration / 2).players[id]!,
      )).toBe(0);
    }
  });

  it("vuruş hazırlığında topu bekletir ve kalan sürede sabit hızla ilerletir", () => {
    const action = {
      ...DEMO_SCRIPT.actions[0]!, duration: 1450, windupMs: 450,
      ball: { from: { x: 52.5, y: 34 }, to: { x: 67.5, y: 34 }, height: 0 },
    };
    const script = { ...DEMO_SCRIPT, actions: [action], durationMs: 1450 };
    expect(positionsAt(script, 450).ball).toEqual({ x: 52.5, y: 34, z: 0 });
    expect(positionsAt(script, 950).ball).toEqual({ x: 60, y: 34, z: 0 });
    expect(positionsAt(script, 1450).ball).toEqual({ x: 67.5, y: 34, z: 0 });
  });

  it("kurtarış boyunca topu kalecide tutar", () => {
    const keeper = DEMO_SCRIPT.players.find((player) => player.role === "GK")!;
    const action = {
      ...DEMO_SCRIPT.actions[0]!, side: keeper.side, kind: "save" as const,
      actor: keeper.id, duration: 2000, ball: undefined,
    };
    const script = { ...DEMO_SCRIPT, actions: [action], durationMs: 2000 };
    for (const ms of [500, 1000, 1999]) {
      const { ball, players } = positionsAt(script, ms);
      expect(distance(ball, players[keeper.id]!)).toBeCloseTo(0, 9);
    }
  });

  it("topa sahip olan bloğu ileri ve geniş, rakibi geri ve dar yerleştirir", () => {
    const ball = { x: 60, y: 20 };
    const shape = (side: "home" | "away") => {
      const action = {
        ...DEMO_SCRIPT.actions[0]!, kind: "dribble" as const, side, actor: undefined, target: undefined,
        duration: 12000, ball: { from: ball, to: ball, height: 0 },
      };
      const script = { ...DEMO_SCRIPT, actions: [action], durationMs: action.duration };
      return positionsAt(script, action.duration).players;
    };
    const attack = shape("home");
    const defend = shape("away");
    expect(attack["home-2"]!.x).toBeGreaterThan(defend["home-2"]!.x);
    expect(attack["home-5"]!.y - attack["home-2"]!.y).toBeGreaterThan(defend["home-5"]!.y - defend["home-2"]!.y);
    expect(defend["home-3"]!.y).toBeLessThan(DEMO_SCRIPT.players[2]!.home.y);
    expect(Math.min(...DEMO_SCRIPT.players.filter(({ side, role }) => side === "home" && role === "DF")
      .map(({ id }) => attack[id]!.x))).toBeLessThan(ball.x);
  });

  it("kaleciyi topun açısına yerleştirir ve top yaklaşınca çizgiye döndürür", () => {
    const keeper = DEMO_SCRIPT.players[0]!;
    const position = (x: number) => {
      const ball = { x, y: 26 };
      const action = {
        ...DEMO_SCRIPT.actions[0]!, kind: "dribble" as const, actor: undefined, target: undefined,
        duration: 10000, ball: { from: ball, to: ball, height: 0 },
      };
      const script = { ...DEMO_SCRIPT, players: [keeper], actions: [action], durationMs: action.duration };
      return positionsAt(script, action.duration).players[keeper.id]!;
    };
    const mid = position(24);
    expect(mid.x).toBeCloseTo(9);
    expect(mid.y).toBeCloseTo(31);
    expect(position(4).x).toBeLessThan(mid.x);
    expect(position(70).x).toBeLessThanOrEqual(3);
  });

  it("walks a substitute onto the pitch and the replaced player off it", () => {
    const [outgoing, incoming] = DEMO_SCRIPT.players.slice(0, 2);
    const script: MatchScript = {
      ...DEMO_SCRIPT,
      players: [outgoing!, incoming!],
      actions: [{
        id: "sub", kind: "substitution", t: 1000, duration: 12000, minute: 60,
        actor: outgoing!.id, target: incoming!.id, side: "home", score: { home: 0, away: 0 },
        commentary: "Oyuncu değişikliği.", highlight: true,
      }],
      durationMs: 14000,
    };
    const start = positionsAt(script, 1000).players;
    const after = positionsAt(script, 13000).players;
    expect(start[incoming!.id]!.y).toBeLessThan(0);
    expect(after[outgoing!.id]!.y).toBeLessThan(0);
    expect(after[incoming!.id]!.y).toBeGreaterThan(0);
  });

  it("faces the ball after a player has stopped", () => {
    const player = DEMO_SCRIPT.players.find((item) => item.role !== "GK")!;
    const action = DEMO_SCRIPT.actions.find((item) => item.kind === "half_time")!;
    const script = {
      ...DEMO_SCRIPT, players: [player], actions: [{ ...action, t: 0, duration: 16000 }], durationMs: 16000,
    };
    const moving = positionsAt(script, 400).players[player.id]!;
    const stopped = positionsAt(script, 15000).players[player.id]!;
    expect(moving.speed).toBeGreaterThan(0);
    expect(stopped.speed).toBe(0);
    const { ball } = positionsAt(script, 15000);
    const angle = Math.atan2(ball.y - stopped.y, ball.x - stopped.x);
    expect(Math.cos(stopped.facing - angle)).toBeCloseTo(1);
    expect(stopped).toEqual(positionsAt(script, 16000).players[player.id]);
  });

  it("samples a prepared 22-player script in under 1 ms per call on average", () => {
    prepareMotion(DEMO_SCRIPT);
    const count = 5000;
    const start = performance.now();
    for (let i = 0; i < count; i++) positionsAt(DEMO_SCRIPT, i * 43 % DEMO_SCRIPT.durationMs);
    expect((performance.now() - start) / count).toBeLessThan(1);
  });
});


const seededTeam = (side: "home" | "away") => ({
  id: side, name: DEMO_SCRIPT[side].name,
  lineup: DEMO_SCRIPT.players.filter((player) => player.side === side)
    .map(({ id, name, role }) => ({ id, name, position: role, rating: 50 })),
});

it("motorun sekiz farklı tohumda ürettiği sakatlıklarda oyunu durdurur ve oyuncuyu sahadan çıkarır", () => {
  const home = seededTeam("home");
  const away = seededTeam("away");
  const matches = [];
  for (let seed = 1; seed <= 128 && matches.length < 8; seed++) {
    const result = simulateMatch(home, away, seed);
    const injuries = result.events.filter(({ type }) => type === "injury");
    if (injuries.length) matches.push({ seed, result, injuries });
  }
  expect(matches).toHaveLength(8);

  for (const { seed, result, injuries } of matches) {
    const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
    const scenes = script.actions.filter(({ kind }) => kind === "injury");
    expect(scenes.map(({ minute, actor }) => [minute, actor]))
      .toEqual(injuries.map(({ minute, playerId }) => [minute, playerId]));
    expect(script.actions.at(-1)!.score).toEqual({ home: result.homeGoals, away: result.awayGoals });
    for (const scene of scenes) {
      const label = `${seed}/${scene.minute}/${scene.actor}`;
      const start = positionsAt(script, scene.t);
      const initial = start.players[scene.actor!]!;
      const outside = ({ y }: PitchPoint) => initial.y <= 34 ? y < 0 : y > 68;
      const next = script.actions[script.actions.indexOf(scene) + 1]!;
      expect(scene.duration, label).toBeGreaterThanOrEqual(4000);
      expect(scene.duration, label).toBeLessThanOrEqual(8000);
      expect(next.t - scene.t, label).toBeCloseTo(20_000);
      let exited = false;
      for (let time = scene.t; time < script.durationMs; time += 100) {
        const frame = positionsAt(script, time);
        const player = frame.players[scene.actor!]!;
        if (time < scene.t + scene.duration) expect(distance(player, initial), label).toBeLessThan(1e-8);
        if (time < next.t) {
          expect(frame.ball, label).toEqual(start.ball);
          expect(frame.possessionOwner, label).toBeUndefined();
        }
        if (time >= scene.t + 20_000 || exited) expect(outside(player), label).toBe(true);
        exited ||= outside(player);
      }
      expect(outside(positionsAt(script, scene.t + 20_000).players[scene.actor!]!), label).toBe(true);
      expect(outside(positionsAt(script, script.durationMs).players[scene.actor!]!), label).toBe(true);
    }
  }
}, 15_000);

describe("gol sevinci ve tünel", () => {
  it.each([1, 2, 3, 4, 5, 6, 42, 158])("motorun ürettiği maçı ölçer (tohum %i)", (seed) => {
    const result = simulateMatch(seededTeam("home"), seededTeam("away"), seed);
    const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
    const tunnel = { x: 52.5, y: 0 };
    const half = script.actions.find((action) => action.kind === "half_time")!;
    const halfStart = positionsAt(script, half.t);
    const halfEnd = positionsAt(script, half.t + half.duration - 100);
    for (const keeper of script.players.filter((player) => player.role === "GK")) {
      const start = halfStart.players[keeper.id]!;
      expect(start.targetFacing).toBeCloseTo(Math.atan2(tunnel.y - start.y, tunnel.x - start.x));
      expect(distance(halfEnd.players[keeper.id]!, tunnel)).toBeLessThan(distance(start, tunnel));
    }
    const final = script.actions.at(-1)!;
    expect(Object.values(positionsAt(script, final.t + 1000).players)
      .some((player) => player.reaction === "handshake")).toBe(true);
    const finalFrame = positionsAt(script, script.durationMs);
    for (const keeper of script.players.filter((player) => player.role === "GK")) {
      expect(distance(finalFrame.players[keeper.id]!, tunnel)).toBeLessThan(12);
    }
    expect(script.actions.filter((action) => action.kind === "goal").map(({ minute, actor }) => [minute, actor]))
      .toEqual(result.events.filter((event) => event.type === "goal").map(({ minute, playerId }) => [minute, playerId]));
    expect(final.score).toEqual({ home: result.homeGoals, away: result.awayGoals });
    const scenes = script.actions.filter((action) => action.kind === "celebration");
    expect(scenes).toHaveLength(result.homeGoals + result.awayGoals);
    for (const scene of scenes) {
      const label = `${seed}/${scene.minute}/${scene.actor}`;
      expect(scene.duration).toBe(6000);
      const returning = script.actions[script.actions.indexOf(scene) - 1]!;
      expect(returning.kind).toBe("goal_return");
      expect(returning.ball?.to).toEqual({ x: 52.5, y: 34 });
      const arrival = returning.t + returning.windupMs! + returning.flightMs!;
      expect(arrival).toBeLessThan(scene.t);
      expect(positionsAt(script, arrival + 1).ball).toEqual({ x: 52.5, y: 34, z: 0 });
      if (returning.actor) {
        const pickup = positionsAt(script, returning.t + returning.windupMs!);
        expect(distance(pickup.players[returning.actor]!, pickup.ball), label).toBeLessThan(0.6);
      }
      const kickoff = script.actions[script.actions.indexOf(scene) + 2]!;
      const ready = positionsAt(script, kickoff.t - 100).players;
      for (const id of Object.keys(kickoff.kickoffPositions!)) {
        expect(ready[id]!.speed, `${label}/${id}`).toBeLessThanOrEqual(2);
      }
      for (let offset = 0; offset < scene.duration; offset += 100) {
        const frame = positionsAt(script, scene.t + offset);
        const scorer = frame.players[scene.actor!]!;
        expect(["knee_slide", "arms_raised"], label).toContain(scorer.reaction);
        const teammates = Object.values(frame.players).filter((player) => player.reaction === "team_celebration");
        expect(teammates.length, label).toBeGreaterThanOrEqual(3);
        expect(teammates.length, label).toBeLessThanOrEqual(5);
        if (offset >= 3000) {
          expect(teammates.filter((player) => distance(player, scorer) < 3).length, label).toBeGreaterThanOrEqual(3);
        }
        for (const opponent of script.players.filter((player) => player.side !== scene.side)) {
          const player = frame.players[opponent.id]!;
          if (player.reaction === "disappointed") expect(player.speed, label).toBeLessThanOrEqual(3);
        }
      }
    }
  });
});

describe("hakemler ve yardımcı kurallar", () => {
  it("sarı kart sırasında hakem sarı kartı gösterir", () => {
    const card = DEMO_SCRIPT.actions.find(({ kind }) => kind === "yellow_card")!;
    expect(refereeAt(DEMO_SCRIPT, card.t + card.duration / 2)).toMatchObject({ card: "yellow", clip: "show_card" });
    expect(refereeAt(DEMO_SCRIPT, card.t + card.duration + 1).card).toBeUndefined();
  });

  it("yardımcı hakemler kendi yarılarında ve kendi çizgilerinde kalır", () => {
    for (const ms of [0, DEMO_SCRIPT.durationMs / 2, DEMO_SCRIPT.durationMs]) {
      const [home, away] = assistantRefereesAt(DEMO_SCRIPT, ms);
      expect(home.y).toBe(68.85);
      expect(home.x).toBeLessThanOrEqual(52.5);
      expect(away.y).toBe(-0.85);
      expect(away.x).toBeGreaterThanOrEqual(52.5);
    }
  });

  it("isHeldSave yalnızca top kalecide kalan şut kurtarışlarında doğrudur", () => {
    const save = DEMO_SCRIPT.actions.find(({ kind }) => kind === "save")!;
    const point = { x: 101, y: 34 };
    const shot = { startZ: 1, arc: 0 };
    expect(isHeldSave(undefined)).toBe(false);
    expect(isHeldSave(save)).toBe(false);
    expect(isHeldSave({ ...save, ball: { from: point, to: point, height: 1, shot } })).toBe(true);
    expect(isHeldSave({ ...save, ball: { from: point, to: point, height: 1 } })).toBe(false);
    expect(isHeldSave({ ...save, kind: "shot", ball: { from: point, to: point, height: 1, shot } })).toBe(false);
  });

  it("isStrike pas ve şutları sayar, faulü saymaz", () => {
    expect(isStrike("pass")).toBe(true);
    expect(isStrike("shot")).toBe(true);
    expect(isStrike("header")).toBe(true);
    expect(isStrike("foul")).toBe(false);
    expect(isStrike("save")).toBe(false);
  });
});
