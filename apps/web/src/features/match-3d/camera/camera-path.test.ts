import { describe, expect, it } from "vitest";
import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
import { actionAt, DEMO_SCRIPT, type ScriptAction } from "@futballion/match-script";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import { ballRelease, playerFacing, stagedBallAt } from "../../live-match/lib/staging";
import { advanceCameraFrame, getCameraPose, smoothCameraPose, type CameraFrame, type CameraMode, type CameraVector } from "./camera-path";

const ball = { x: 52.5, y: 34 };
const action: ScriptAction = {
  id: "vurus", t: 1000, duration: 500, minute: 1, kind: "shot", side: "home",
  commentary: "Şut!", score: { home: 0, away: 0 }, highlight: true,
};

describe("kamera yolu", () => {
  it("yayında yandan takip eder ve merkezdeki küçük hareketleri yok sayar", () => {
    const first = getCameraPose("broadcast", ball);
    const next = getCameraPose("broadcast", { x: 72.5, y: 40 });
    expect(first.position).toEqual([0, 21, 41]);
    expect(getCameraPose("broadcast", { x: 51, y: 36 })).toEqual(first);
    expect(next.target[0]).toBeGreaterThan(15);

    const partial = smoothCameraPose(first, next, 0.1);
    expect(partial.target[0]).toBeGreaterThan(0);
    expect(partial.target[0]).toBeLessThan(next.target[0]);
    expect(smoothCameraPose(partial, next, 0)).toBe(partial);
    expect(smoothCameraPose(smoothCameraPose(first, next, 0.05), next, 0.05).target[0])
      .toBeCloseTo(partial.target[0]);

    let current = first;
    for (let frame = 0; frame < 120; frame++) {
      const moved = smoothCameraPose(current, next, 1 / 60);
      expect(moved.target[0]).toBeGreaterThanOrEqual(current.target[0]);
      expect(moved.target[0]).toBeLessThan(next.target[0]);
      current = moved;
    }
    expect(current.target[0]).toBeCloseTo(next.target[0], 3);
  });

  it.each(["shot", "header", "goal"] as const)("%s sırasında hücum yönüne bakar ve yumuşak yaklaşır", (kind) => {
    const normal = getCameraPose("broadcast", ball);
    const zoom = getCameraPose("broadcast", ball, { ...action, kind });
    expect(zoom.target[0]).toBeGreaterThan(normal.target[0]);
    expect(getCameraPose("broadcast", ball, { ...action, kind, side: "away" }).target[0]).toBeLessThan(0);
    expect(zoom.position[1]).toBeLessThan(normal.position[1]);
    const partial = smoothCameraPose(normal, zoom, 1 / 60);
    expect(partial.position[1]).toBeGreaterThan(zoom.position[1]);
    expect(partial.position[1]).toBeLessThan(normal.position[1]);
  });

  it("sakin top dolaşımında geniş yayın açısını korur", () => {
    expect(getCameraPose("broadcast", ball, { ...action, kind: "pass", highlight: false }))
      .toEqual(getCameraPose("broadcast", ball));
  });

  it("kuş bakışında topun üstüne, oyuncu modunda bakış yönünün arkasına geçer", () => {
    expect(getCameraPose("overhead", ball).position).toEqual([0, 75, 0.1]);
    expect(getCameraPose("behind-player", ball, undefined, {
      actorPosition: { x: 60.5, y: 36 }, actorDirection: { x: 0, y: 2 },
    })).toEqual({ position: [8, 4, -7], target: [8, 1.2, 7] });
  });

  it("golde top yerine golcüyü, tekrarda iki kalenin de arkasından topu kadraja alır", () => {
    const goal = { ...action, kind: "goal" } as const;
    expect(getCameraPose("overhead", ball, { ...goal, kind: "celebration" }, {
      actorPosition: { x: 92.5, y: 36 },
    }).target).toEqual([40, 1.2, 2]);
    expect(getCameraPose("overhead", ball, action, { replayGoal: goal }))
      .toEqual({ position: [66, 13, 8], target: [0, 1, 0] });
    expect(getCameraPose("broadcast", ball, action, { replayGoal: { ...goal, side: "away" } }).position[0])
      .toBeLessThan(-52.5);
  });

  it("topun varış noktasına doğru en çok 300 ms önden bakar", () => {
    const pass = { ...action, ball: { from: ball, to: { x: 62.5, y: 34 }, height: 0 } };
    expect(getCameraPose("overhead", ball, pass, { timeMs: 1000 }).target[0]).toBe(6);
    expect(getCameraPose("overhead", pass.ball.to, pass, { timeMs: 1499 }).target[0]).toBe(10);
  });

  it("önemli an başlangıcında 300 ms boyunca yakınlaşmaya devam eder", () => {
    const wide = getCameraPose("overhead", ball);
    const zoom = getCameraPose("overhead", ball, action);
    let frame = advanceCameraFrame(undefined, "overhead", ball, 1000, 1 / 60);
    for (let i = 1; i <= 18; i++) {
      const next = advanceCameraFrame(frame, "overhead", ball, 1000 + i * 1000 / 60, 1 / 60, action);
      expect(next.pose.position[1]).toBeLessThan(frame.pose.position[1]);
      frame = next;
    }
    expect(frame.pose.position[1]).toBeGreaterThan(zoom.position[1] + (wide.position[1] - zoom.position[1]) * 0.1);
  });

  it("oyuncu değişiminden 600 ms sonra bile yeni konuma yaklaşmaya devam eder", () => {
    const context = { actorPosition: { x: 62.5, y: 34 } };
    let frame = advanceCameraFrame(undefined, "behind-player", ball, 0, 1 / 60);
    for (let i = 1; i <= 36; i++) {
      frame = advanceCameraFrame(frame, "behind-player", ball, i * 1000 / 60, 1 / 60, undefined, context);
    }
    expect(frame.pose.position[0]).toBeLessThan(getCameraPose("behind-player", ball, undefined, context).position[0] - 1);
  });

  it("oynatma hızını, sarmayı ve planlı kesmeleri ayırt eder", () => {
    const frame = advanceCameraFrame(undefined, "overhead", ball, 1000, 1 / 60);
    const moved = { x: 70, y: 34 };
    const target = getCameraPose("overhead", moved);
    expect(advanceCameraFrame(frame, "overhead", moved, 1067, 1 / 60).pose).not.toEqual(target);
    for (const time of [800, 1400]) {
      expect(advanceCameraFrame(frame, "overhead", moved, time, 1 / 60).pose).toEqual(target);
    }
    const celebration = { ...action, kind: "celebration", t: 1010 } as const;
    const cut = advanceCameraFrame(frame, "overhead", moved, 1017, 1 / 60, celebration);
    expect(cut.pose).toEqual(getCameraPose("overhead", moved, celebration));
    expect(advanceCameraFrame(cut, "overhead", ball, 1034, 1 / 60, celebration).pose)
      .not.toEqual(getCameraPose("overhead", ball, celebration));
    const replayGoal = { ...action, kind: "goal" } as const;
    expect(advanceCameraFrame(frame, "overhead", moved, 1017, 1 / 60, action, { replayGoal }).pose)
      .toEqual(getCameraPose("overhead", moved, action, { replayGoal }));
  });
});

const modes: CameraMode[] = ["broadcast", "overhead", "behind-player"];
const distance = (a: CameraVector, b: CameraVector) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const teams = [HOME_TEAM, AWAY_TEAM];
const players = teams.flatMap((team) => team.lineup.map((player, index) => ({
  id: player.id, club_id: team.id, last_name: player.name, shirt_number: index + 1, position: player.position,
})));

it.each([1, 2, 3, 4, 5, 6, 7, 8])("60 FPS kamera hareket sınırları, maç tohumu %i", (seed) => {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const { script, isDemo } = prepareMatchScript("m" + seed, seed, result, DEMO_SCRIPT, players);
  expect(isDemo).toBe(false);
  const highlight = script.actions.find((item, index) => index > 0 && item.highlight
    && item.kind !== "celebration" && item.duration > 350 && !script.actions[index - 1].highlight);
  expect(highlight).toBeDefined();
  const frames: Partial<Record<CameraMode, CameraFrame>> = {};
  let positionMax = 0;
  let targetMax = 0;
  let lastAction: ScriptAction | undefined;
  let release: ReturnType<typeof ballRelease>;
  let zoomStart: number | undefined;
  let zoomMeasured = false;
  for (let i = 0; i * 1000 / 60 <= script.durationMs; i++) {
    const time = i * 1000 / 60;
    const action = actionAt(script, time);
    if (action !== lastAction) release = ballRelease(script, action);
    const active = action && time < action.t + action.duration ? action : undefined;
    const motion = positionsAt(script, time);
    const staged = stagedBallAt(script, action, time, motion.ball, release);
    const actor = active?.actor ? motion.players[active.actor] : undefined;
    const facing = actor ? playerFacing(actor, active) : 0;
    const context = { actorPosition: actor, actorDirection: actor ? { x: Math.cos(facing), y: Math.sin(facing) } : undefined };
    for (const mode of modes) {
      const previous = frames[mode];
      const next = advanceCameraFrame(previous, mode, staged, time, 1 / 60, active, context);
      if (mode === "overhead" && previous && active && active === highlight) {
        if (action !== lastAction) zoomStart = previous.pose.position[1];
        if (!zoomMeasured && zoomStart !== undefined && time >= active.t + 300) {
          const desired = getCameraPose(mode, staged, active, { ...context, timeMs: time });
          expect(next.pose.position[1]).toBeLessThan(zoomStart);
          expect(next.pose.position[1]).toBeGreaterThan(desired.position[1] + (zoomStart - desired.position[1]) * 0.1);
          expect(advanceCameraFrame({ ...previous, timeMs: time - 500 }, mode, staged, time, 1 / 60, active, context).pose)
            .toEqual(desired);
          zoomMeasured = true;
        }
      }
      const cut = mode !== "broadcast" && active?.highlight && active.kind === "celebration" && action !== lastAction;
      if (previous && !cut) {
        positionMax = Math.max(positionMax, distance(previous.pose.position, next.pose.position));
        targetMax = Math.max(targetMax, distance(previous.pose.target, next.pose.target));
      }
      frames[mode] = next;
    }
    lastAction = action;
  }
  expect(positionMax).toBeLessThanOrEqual(1.2);
  expect(targetMax).toBeLessThanOrEqual(1.5);
  expect(zoomMeasured).toBe(true);
}, 15_000);
