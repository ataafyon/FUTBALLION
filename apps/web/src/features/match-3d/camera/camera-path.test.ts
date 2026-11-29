import { describe, expect, it } from "vitest";
import type { ScriptAction } from "@futballion/match-script";
import { getCameraPose, smoothCameraPose } from "./camera-path";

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
    expect(getCameraPose("overhead", ball, goal, {
      actorPosition: { x: 92.5, y: 36 },
    }).target).toEqual([40, 1.2, 2]);
    expect(getCameraPose("overhead", ball, action, { replayGoal: goal }))
      .toEqual({ position: [66, 13, 8], target: [0, 1, 0] });
    expect(getCameraPose("broadcast", ball, action, { replayGoal: { ...goal, side: "away" } }).position[0])
      .toBeLessThan(-52.5);
  });
});
