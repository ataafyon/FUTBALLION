import { describe, expect, it } from "vitest";
import type { ScriptAction } from "@futballion/match-script";
import { getCameraPose, smoothCameraPose } from "./camera-path";

const ball = { x: 52.5, y: 34 };
const action: ScriptAction = {
  id: "vurus", t: 1000, duration: 500, minute: 1, kind: "shot", side: "home",
  commentary: "Şut!", score: { home: 0, away: 0 },
};

describe("kamera yolu", () => {
  it("yayında topu kenardan ve yüksekten takip eder", () => {
    const first = getCameraPose("broadcast", ball);
    const next = getCameraPose("broadcast", { x: 72.5, y: 40 });
    expect(first.position).toEqual([0, 32, 45]);
    expect(next.target).toEqual([20, 0, 6]);

    const partial = smoothCameraPose(first, next, 0.1);
    expect(partial.target[0]).toBeGreaterThan(0);
    expect(partial.target[0]).toBeLessThan(20);
    expect(smoothCameraPose(partial, next, 0.1).target[0])
      .toBeCloseTo(smoothCameraPose(first, next, 0.2).target[0]);
  });

  it.each(["shot", "header"] as const)("%s sırasında hafifçe yaklaşır", (kind) => {
    const normal = getCameraPose("broadcast", ball);
    const zoom = getCameraPose("broadcast", ball, { ...action, kind });
    expect(zoom.target).toEqual(normal.target);
    expect(zoom.position[1]).toBeLessThan(normal.position[1]);
    expect(zoom.position[1]).toBeGreaterThan(normal.position[1] * 0.8);
  });

  it("kuş bakışında topun üstüne, oyuncu modunda bakış yönünün arkasına geçer", () => {
    expect(getCameraPose("overhead", ball).position).toEqual([0, 75, 0.1]);
    expect(getCameraPose("behind-player", ball, undefined, {
      actorPosition: { x: 60.5, y: 36 }, actorDirection: { x: 0, y: 2 },
    })).toEqual({ position: [8, 4, -7], target: [8, 1.2, 7] });
  });

  it("golde top yerine golcüyü, tekrarda iki kalenin de arkasından topu kadraja alır", () => {
    const goal = { ...action, kind: "goal" } as const;
    expect(getCameraPose("overhead", ball, goal, {
      actorPosition: { x: 92.5, y: 36 },
    }).target).toEqual([40, 1.2, 2]);
    expect(getCameraPose("overhead", ball, action, { replayGoal: goal }))
      .toEqual({ position: [66, 13, 8], target: [0, 1, 0] });
    expect(getCameraPose("broadcast", ball, action, { replayGoal: { ...goal, side: "away" } }).position[0])
      .toBeLessThan(-52.5);
  });
});
