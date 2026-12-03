import { simulateMatch } from "@futballion/engine";
import { isHeldSave, positionsAt } from "@futballion/match-motion";
import { actionAt, buildScript, DEMO_SCRIPT, inPenaltyArea, metresBetween } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { impactAt } from "../../match-3d/animation";
import { applyCharacterAnimation } from "../../match-3d/character/animation-controller";
import { bodyFor } from "../../match-3d/character/config";
import { BIND, DIM } from "../../match-3d/character/dims";
import { createRig } from "../../match-3d/character/rig";
import { audioActionAt } from "../../match-3d/audio/timing";
import { HOME_TEAM, AWAY_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import { matchFrame } from "./clock";
import { BALL_RADIUS, ballRelease, ballShadowAt, playerAnimation, playerAnimationFrame, playerLift, stagedBallAt, stagedBallSpin } from "./staging";

it("sahne tepkilerini ve kalecinin santraya atışını animasyona bağlar", () => {
  const base = DEMO_SCRIPT.actions[0]!;
  const player = Object.values(positionsAt(DEMO_SCRIPT, 0).players)[0]!;
  const celebration = { ...base, kind: "celebration" as const, duration: 6000 };
  expect(playerAnimationFrame(celebration, celebration.t + 3000, { ...player, reaction: "arms_raised" }, "player").layers)
    .toContainEqual({ name: "goal", phase: 0.5, weight: 1 });
  expect(playerAnimationFrame(celebration, celebration.t + 3000, { ...player, reaction: "knee_slide" }, "player").layers)
    .toContainEqual({ name: "celebration", phase: 0.5, weight: 1 });

  const returning = { ...base, actor: "keeper", kind: "goal_return" as const, duration: 4500, windupMs: 300 };
  expect(playerAnimationFrame(returning, returning.t + 300, player, "keeper").layers)
    .toContainEqual({ name: "distribute", phase: 0.5, weight: 1 });
  expect(playerAnimationFrame(returning, returning.t + 1000, player, "keeper").layers)
    .not.toContainEqual(expect.objectContaining({ name: "distribute" }));
});

it("sekiz maçta kaleci temasını, topun devamını ve ceza sahası sınırını korur", () => {
  const rows = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, i) => ({
    id: player.id, club_id: team.id, last_name: player.name, shirt_number: i + 1, position: player.position,
  })));
  const outcomes = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const build = () => prepareMatchScript(`kaleci-${seed}`, seed, result, DEMO_SCRIPT, rows).script;
    const script = build();
    expect(script).toEqual(build());
    expect(script.actions.at(-1)?.score).toEqual({ home: result.homeGoals, away: result.awayGoals });
    expect(script.actions.filter((action) => action.kind === "goal").map(({ actor, minute }) => ({ actor, minute })))
      .toEqual(result.events.filter((event) => event.type === "goal").map(({ playerId, minute }) => ({ actor: playerId, minute })));
    let saves = 0;
    script.actions.forEach((action, index) => {
      const actor = script.players.find((player) => player.id === action.actor);
      if (action.kind === "dribble" && actor?.role === "GK" && action.ball) {
        expect(action.ball.from).toEqual(inPenaltyArea(action.ball.from, actor.side));
        expect(action.ball.to).toEqual(inPenaltyArea(action.ball.to, actor.side));
        for (let ms = action.t; ms < action.t + action.duration; ms += 100) {
          const { ball } = positionsAt(script, ms);
          expect(metresBetween(ball, inPenaltyArea(ball, actor.side))).toBeLessThan(0.001);
        }
      }
      if (action.kind !== "save") return;
      saves++;
      const shot = script.actions[index - 1]!;
      const next = script.actions[index + 1]!;
      const contact = positionsAt(script, action.t);
      const keeper = contact.players[action.actor!]!;
      const label = `seed ${seed}, eylem ${action.id}`;
      expect(actor?.role).toBe("GK");
      expect(action.ball?.from).toEqual(shot.ball?.to);
      expect(Math.hypot(metresBetween(contact.ball, keeper), contact.ball.z - 1), label).toBeLessThanOrEqual(1.6);
      expect(contact.ball.z).toBeCloseTo(1.2);
      const before = action.t - 0.001;
      const staged = stagedBallAt(script, shot, before, positionsAt(script, before).ball, ballRelease(script, shot));
      expect(metresBetween(staged, contact.ball), label).toBeLessThan(0.01);
      expect(staged.z).toBeCloseTo(contact.ball.z);
      expect(next.ball, label).toBeDefined();
      expect(metresBetween(next.ball!.from, action.ball!.to), label).toBeLessThanOrEqual(1);
      if (isHeldSave(action)) {
        outcomes.add(next.kind);
        expect(action.duration).toBeGreaterThanOrEqual(2000);
        expect(next.actor).toBe(action.actor);
        expect(playerAnimationFrame(action, action.t, keeper, action.actor!).layers)
          .toMatchObject([{ name: "catch", weight: 1 }]);
        if (next.kind === "pass") {
          const releaseTime = next.t + next.windupMs!;
          const thrower = positionsAt(script, releaseTime).players[next.actor!]!;
          expect(playerAnimationFrame(next, releaseTime, thrower, next.actor!).layers)
            .toMatchObject([{ name: "distribute", weight: 1 }]);
        }
        for (let ms = action.t; ms < action.t + action.duration; ms += 100) {
          const frame = positionsAt(script, ms);
          expect(frame.ball.z).toBeCloseTo(1.2);
          expect(metresBetween(frame.ball, frame.players[action.actor!]!), label).toBeLessThanOrEqual(1.6);
        }
      } else {
        outcomes.add(next.kind === "corner" ? "corner" : "rebound");
        expect(next.actor).toBe(action.target);
        if (next.kind === "corner") expect(next.side).not.toBe(action.side);
      }
    });
    expect(saves).toBeGreaterThan(0);
  }
  expect(outcomes).toEqual(new Set(["pass", "long_ball", "corner", "rebound"]));
}, 30_000);

describe("canlı 3D maç", () => {
  it("altyazı, ses ve aktörün animasyonu aynı anda aynı eyleme geçer", () => {
    for (const action of DEMO_SCRIPT.actions) {
      const before = matchFrame(DEMO_SCRIPT, action.t - 0.01);
      expect(before.action).not.toBe(action);
      expect(audioActionAt(DEMO_SCRIPT, action.t - 0.01)).not.toBe(action);
      const frame = matchFrame(DEMO_SCRIPT, action.t);
      expect(frame.subtitles.at(-1)).toBe(action);
      expect(audioActionAt(DEMO_SCRIPT, action.t)).toBe(frame.action);
      for (const player of DEMO_SCRIPT.players) {
        expect(playerAnimation(frame.action, action.t, player.id)).toBe(
          player.id === action.actor ? frame.action : undefined,
        );
      }
    }
  });

  it("kafa vuruşuyla devam etmeyen uzun topu temas pozuna kadar tutar ve alıcıya gönderir", () => {
    const index = DEMO_SCRIPT.actions.findIndex((item) => item.kind === "long_ball");
    const action = DEMO_SCRIPT.actions[index]!;
    const script = { ...DEMO_SCRIPT, actions: DEMO_SCRIPT.actions.slice(0, index + 1), durationMs: action.t + action.duration };
    const release = ballRelease(script, action)!;
    const impact = impactAt(action.kind)!;
    const ballAt = (ms: number) => stagedBallAt(script, action, ms, positionsAt(script, ms).ball, release);
    expect(release.ms).toBe(action.t + impact * action.duration);
    const player = positionsAt(script, release.ms).players[action.actor!]!;
    expect(playerAnimationFrame(action, release.ms, player, action.actor!).layers).toEqual([{ name: "long_ball", phase: impact, weight: 1 }]);
    expect(ballAt(release.ms - 1)).toEqual(release.contact);
    expect(ballAt(release.ms)).toEqual(release.contact);
    expect(ballAt(release.ms + 1)).not.toEqual(release.contact);
    const end = action.t + action.duration;
    const receiver = positionsAt(script, end).players[action.target!]!;
    expect(ballAt(end)).toEqual({
      x: receiver.x + 0.5 * Math.cos(receiver.facing),
      y: receiver.y + 0.5 * Math.sin(receiver.facing),
      z: 0,
    });
  });

  it("eylem bitince aktörün eylem animasyonunu sonlandırır", () => {
    const action = DEMO_SCRIPT.actions[0];
    expect(playerAnimation(action, action.t + action.duration, action.actor!)).toBeUndefined();
  });

  it("kafa vuruşunda top baş hizasında ve temas karesinde ayrılır", () => {
    const action = DEMO_SCRIPT.actions.find((item) => item.kind === "header")!;
    const release = ballRelease(DEMO_SCRIPT, action)!;
    expect(release.ms).toBe(action.t + impactAt("header")! * action.duration);
    expect(release.contact.z).toBeGreaterThan(1);
  });
});

const team = (side: "home" | "away") => ({
  id: side, name: side,
  lineup: DEMO_SCRIPT.players.filter((player) => player.side === side)
    .map(({ id, name, role }) => ({ id, name, position: role, rating: 50 })),
});

describe("topun inişi ve kontrolü", () => {
  it.each([1, 2, 3, 42, 158, 5, 7, 19])("motor senaryosunda sekmeyi ve pas frenini ölçer (%i)", (seed) => {
    const result = simulateMatch(team("home"), team("away"), seed);
    const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
    const aerial = script.actions.find((action, index) =>
      (action.kind === "long_ball" || action.kind === "corner") && action.ball &&
      (action.ball.shot?.arc ?? action.ball.height) > 0.8 &&
      script.actions[index + 1]?.kind !== "header" && ballRelease(script, action, true));
    const ground = script.actions.find((action) =>
      (action.kind === "pass" || action.kind === "kickoff") && action.target &&
      action.ball?.height === 0 && !action.ball.shot && ballRelease(script, action, true));
    expect(aerial).toBeDefined();
    expect(ground).toBeDefined();
    const sample = (action: NonNullable<typeof aerial>) => {
      const release = ballRelease(script, action, true)!;
      const end = action.t + action.duration;
      const at = (ms: number) => stagedBallAt(script, action, ms, positionsAt(script, ms).ball, release);
      return { at, release, end, duration: end - release.ms };
    };
    const flight = sample(aerial!);
    const heights = Array.from({ length: 101 }, (_, i) => flight.at(flight.release.ms + flight.duration * i / 100).z);
    const peak = heights.indexOf(Math.max(...heights));
    const landing = heights.findIndex((height, i) => i > peak && height < 0.1);
    expect(landing).toBeGreaterThan(peak);
    expect(Math.max(...heights.slice(landing + 1, -1))).toBeGreaterThan(0.2);
    expect(flight.at(flight.end).z).toBe(0);
    const landingMs = flight.release.ms + (flight.duration - Math.min(200, flight.duration * 0.3)) / 1.5;
    const incoming = metresBetween(flight.at(landingMs - 1), flight.at(landingMs));
    const outgoing = metresBetween(flight.at(landingMs), flight.at(landingMs + 1));
    expect(outgoing / incoming).toBeCloseTo(0.7);

    const pass = sample(ground!);
    const start = pass.at(pass.release.ms);
    const end = pass.at(pass.end);
    const firstDistance = metresBetween(start, pass.at(pass.release.ms + pass.duration * 0.1));
    const lastDistance = metresBetween(pass.at(pass.end - pass.duration * 0.1), end);
    expect(firstDistance).toBeGreaterThan(lastDistance * 3);
    const receiver = positionsAt(script, pass.end).players[ground!.target!]!;
    expect(end.x).toBeCloseTo(receiver.x + 0.5 * Math.cos(receiver.facing));
    expect(end.y).toBeCloseTo(receiver.y + 0.5 * Math.sin(receiver.facing));
    const spin = stagedBallSpin(ground!, pass.end, pass.release, script);
    expect(spin.x).toBeCloseTo((end.y - start.y) / BALL_RADIUS);
    expect(spin.z).toBeCloseTo(-(end.x - start.x) / BALL_RADIUS);
  }, 20_000);

  it("gölge lekesini yükseklik arttıkça küçültür ve soldurur", () => {
    expect(ballShadowAt(0)).toEqual({ scale: 1, opacity: 1 });
    expect(ballShadowAt(5).opacity).toBeLessThanOrEqual(0.4);
    expect(ballShadowAt(5).scale).toBeLessThan(ballShadowAt(0).scale);
    expect(ballShadowAt(10).opacity).toBeLessThan(ballShadowAt(5).opacity);
  });
});

it("sekiz motor maçında orta inişini zıplayan oyuncunun başıyla buluşturur", () => {
  const { bones } = createRig();
  let contacts = 0;
  for (const seed of [1, 2, 3, 42, 158, 5, 7, 19]) {
    const result = simulateMatch(team("home"), team("away"), seed);
    const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
    for (const action of script.actions) {
      if (action.kind !== "header" || !action.actor || !action.ball) continue;
      contacts++;
      const id = action.actor;
      const release = ballRelease(script, action, true)!;
      const { ms } = release;
      const { players, ball } = positionsAt(script, ms);
      const player = players[id]!;
      const lift = playerLift(action, ms, id);
      expect(lift).toBeGreaterThanOrEqual(0.3);
      expect(playerLift(action, ms - 100, id)).toBeLessThan(lift);
      expect(playerLift(action, ms + 100, id)).toBeLessThan(lift);
      expect(playerLift(action, action.t + action.duration, id)).toBe(0);
      expect(playerLift(action, ms, "other")).toBe(0);
      expect(metresBetween(player, action.ball.from)).toBeLessThanOrEqual(1.2);
      applyCharacterAnimation(bones, bodyFor(id), playerAnimationFrame(action, ms, player, id));
      const head = bones.head.localToWorld(new Vector3(0, DIM.headCenterY - BIND.head[1], 0));
      head.applyAxisAngle(new Vector3(0, 1, 0), Math.PI / 2 - player.facing);
      head.add(new Vector3(player.x, lift, player.y));
      const contact = stagedBallAt(script, action, ms, ball, release);
      const center = new Vector3(contact.x, contact.z + BALL_RADIUS, contact.y);
      expect(center.distanceTo(head)).toBeLessThanOrEqual(0.35);
      expect(center.y).toBeGreaterThanOrEqual(2.1);
      expect(center.y).toBeLessThanOrEqual(2.6);
      const incomingAt = (time: number) => {
        const active = actionAt(script, time);
        return stagedBallAt(script, active, time, positionsAt(script, time).ball, ballRelease(script, active, true));
      };
      const before = incomingAt(ms - 1);
      expect(Math.hypot(before.x - contact.x, before.y - contact.y, before.z - contact.z)).toBeLessThan(0.04);
      expect(incomingAt(ms - 100).z).toBeGreaterThan(contact.z);
      const start = action.t;
      const beforeStart = incomingAt(start - 1);
      const afterStart = incomingAt(start);
      expect(Math.hypot(beforeStart.x - afterStart.x, beforeStart.y - afterStart.y, beforeStart.z - afterStart.z)).toBeLessThan(0.04);
    }
  }
  expect(contacts).toBeGreaterThanOrEqual(8);
}, 20_000);

it("sekiz motor maçında şut çıkışını, kale çizgisini ve duruşu ölçer", () => {
  const cells = new Set<string>();
  const seen = new Set<string>();
  for (const seed of [1, 2, 3, 42, 158, 5, 7, 19]) {
    const result = simulateMatch(team("home"), team("away"), seed);
    const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
    expect(buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed)).toEqual(script);
    expect(script.actions.filter(({ kind }) => kind === "goal").map(({ minute, actor }) => [minute, actor]))
      .toEqual(result.events.filter(({ type }) => type === "goal").map(({ minute, playerId }) => [minute, playerId]));
    const strikes = result.events.filter(({ type }) => type === "goal" || type === "chance" || type === "penalty_missed");
    let strikeIndex = 0;
    script.actions.forEach((action, index) => {
      const path = action.ball;
      if (!path?.shot || !["shot", "header", "penalty"].includes(action.kind)) return;
      const event = strikes[strikeIndex++];
      expect(action.minute).toBe(event.minute);
      const { crossing, netImpact, stop, grazedPost } = path.shot;
      const outcome = script.actions[index + 1];
      seen.add(action.kind);
      seen.add(outcome.kind);
      if (grazedPost) seen.add("post");
      const line = action.side === "home" ? 105 : 0;
      const direction = action.side === "home" ? 1 : -1;
      const windup = action.windupMs!;
      const flight = action.duration - windup;
      const launch = action.t + windup;
      const release = ballRelease(script, action);
      const end = stop ?? path.to;
      const distance = crossing
        ? Math.hypot(crossing.x - path.from.x, crossing.y - path.from.y) + Math.hypot(end.x - crossing.x, end.y - crossing.y)
        : Math.hypot(end.x - path.from.x, end.y - path.from.y);
      expect(distance * 1000 / flight).toBeGreaterThanOrEqual(18);
      expect(distance * 1000 / flight).toBeLessThanOrEqual(32);
      const at = (progress: number) => {
        const ms = progress === 1 ? action.t + action.duration : launch + flight * progress;
        return stagedBallAt(script, action, ms, positionsAt(script, ms).ball, release);
      };
      if (action.kind === "shot" && event.zone && !event.setPiece) {
        const x = action.side === "home" ? path.from.x : 105 - path.from.x;
        const y = action.side === "home" ? path.from.y : 68 - path.from.y;
        expect(Math.floor(x / 17.5)).toBe(event.zone.band);
        expect(Math.floor(y / 13.6)).toBe(event.zone.lane);
        if (event.zone.band === 4) {
          const range = Math.hypot(105 - x, 34 - y);
          expect(range).toBeGreaterThanOrEqual(17.999999);
          expect(range).toBeLessThanOrEqual(30.000001);
        }
      }
      if (action.kind === "penalty") expect(Math.hypot(path.from.x - (line - 11 * direction), path.from.y - 34)).toBeLessThanOrEqual(0.3);
      if (action.kind === "header") {
        expect((line - path.from.x) * direction).toBeLessThanOrEqual(16.5);
        expect(Math.abs(path.from.y - 34)).toBeLessThanOrEqual(20.16);
        expect(at(0).z).toBeGreaterThanOrEqual(1.6);
        expect(at(0).z).toBeLessThanOrEqual(2.6);
        expect(at(0.5).z).toBeLessThan(at(0).z);
      }
      if (outcome.kind === "save") {
        expect(action.target).toBe(outcome.actor);
        expect(Math.abs(path.to.y - 34)).toBeLessThanOrEqual(5);
        expect((line - path.to.x) * direction).toBeGreaterThan(0);
        expect((line - path.to.x) * direction).toBeLessThanOrEqual(2.4 + 1e-9);
        return;
      }
      expect(crossing).toBeDefined();
      const actual = at(crossing!.progress);
      expect(actual.x).toBeCloseTo(line);
      expect(actual.y).toBeCloseTo(crossing!.y);
      expect(actual.z).toBeCloseTo(crossing!.z);
      if (outcome.kind === "goal") {
        expect(actual.y).toBeGreaterThanOrEqual(30.8);
        expect(actual.y).toBeLessThanOrEqual(37.2);
        expect(actual.z).toBeGreaterThanOrEqual(0.1);
        expect(actual.z).toBeLessThanOrEqual(2.2);
        cells.add([actual.y, actual.z].map((n) => Math.round(n * 4)).join(","));
        expect((at(netImpact!.progress).x - line) * direction).toBeCloseTo(2);
        expect(at(netImpact!.progress).z).toBeCloseTo(netImpact!.z);
      } else {
        expect(Math.abs(actual.y - 34) > 3.9 || actual.z > 2.6).toBe(true);
        expect((stop!.x - line) * direction).toBeGreaterThanOrEqual(3);
        expect(Math.hypot(stop!.x - line, stop!.y - actual.y)).toBeLessThanOrEqual(8.000001);
        expect(at(1).x).toBeCloseTo(stop!.x);
        expect(at(1).z).toBeCloseTo(0);
      }
    });
    expect(strikeIndex).toBe(strikes.length);
  }
  expect(cells.size).toBeGreaterThanOrEqual(20);
  for (const kind of ["shot", "header", "penalty", "goal", "miss", "save", "post"]) expect(seen.has(kind), kind).toBe(true);
}, 20_000);

describe("motor senaryosunda oyuncu pozları", () => {
  it.each([1, 2, 3, 42, 158, 5, 7, 19])("adım fazını ve kaleci tepkisini doğrular (%i)", (seed) => {
    const result = simulateMatch(team("home"), team("away"), seed);
    const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
    const ms = 100;
    const frame = positionsAt(script, ms);
    const [first, second] = Object.values(frame.players).filter((player) => !player.goalkeeper);
    const running = { ...first!, speed: 8, distance: 0 };
    const actor = "hareket-testi";
    const idle = (motion: typeof running, time = ms) => playerAnimationFrame(undefined, time, motion, actor);
    expect(idle(running).layers).not.toEqual(idle({ ...running, strideOffset: second!.strideOffset }).layers);
    const advanced = { ...running, distance: 1 };
    expect(idle(advanced).layers).not.toEqual(idle(running).layers);
    expect(idle(advanced, ms + 100)).toEqual(idle(advanced));
    expect(idle({ ...running, speed: 0.5 }).gait).toBeLessThan(idle(running).gait);
    expect(idle({ ...running, speed: 0 }).gait).toBe(0);

    const shot = script.actions.find((action) => action.kind === "shot" && action.ball &&
      Math.abs(action.ball.to.x - (action.side === "away" ? 0 : 105)) <= 5 &&
      Math.abs(action.ball.to.y - 34) <= 11)!;
    expect(shot).toBeDefined();
    const impact = shot.t + shot.windupMs!;
    const active = actionAt(script, impact);
    expect(active).toBe(shot);
    const [keeperId, keeper] = Object.entries(positionsAt(script, impact).players)
      .find(([, player]) => player.threatened)!;
    expect(keeper?.goalkeeper).toBe(true);
    const ready = playerAnimationFrame(active, impact, { ...keeper, speed: 0 }, keeperId);
    expect(ready.layers.some(({ name }) => name === "keeper_ready")).toBe(true);
    const sliding = { ...keeper, speed: 3, lateralSpeed: 3, backwardSpeed: 0, targetFacing: null };
    expect(idle(sliding).layers.some(({ name }) => name === "sidestep")).toBe(true);
  });
});
