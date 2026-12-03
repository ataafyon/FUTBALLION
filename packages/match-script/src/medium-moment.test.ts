import { describe, expect, it } from "vitest";
import { isMediumMoment } from "./highlights";
import type { ActionKind, ScriptAction } from "./types";

function action(
  kind: ActionKind,
  side: "home" | "away" | null,
  from: number,
  to: number,
  restart?: ScriptAction["restart"],
): ScriptAction {
  return {
    id: "a", t: 0, duration: 1000, minute: 10, kind, highlight: false, side, restart,
    ball: { from: { x: from, y: 34 }, to: { x: to, y: 34 } },
    commentary: "",
  } as unknown as ScriptAction;
}

describe("isMediumMoment", () => {
  it("topsuz, tarafsız veya santra eylemlerini saymaz", () => {
    expect(isMediumMoment({ ...action("shot", "home", 80, 105), ball: undefined })).toBe(false);
    expect(isMediumMoment(action("shot", null, 80, 105))).toBe(false);
    expect(isMediumMoment(action("pass", "home", 70, 90, "goal"))).toBe(false);
  });

  it("kaleden en az 20 metre uzaktan şutu sayar, yakın şutu saymaz", () => {
    expect(isMediumMoment(action("shot", "home", 85, 105))).toBe(true);
    expect(isMediumMoment(action("shot", "home", 95, 105))).toBe(false);
    expect(isMediumMoment(action("shot", "away", 20, 0))).toBe(true);
    expect(isMediumMoment(action("shot", "away", 10, 0))).toBe(false);
  });

  it("rakip ceza sahası önüne ileri pas, uzun top ve top sürmeyi sayar", () => {
    expect(isMediumMoment(action("pass", "home", 70, 90))).toBe(true);
    expect(isMediumMoment(action("long_ball", "home", 40, 85))).toBe(true);
    expect(isMediumMoment(action("dribble", "away", 30, 15))).toBe(true);
  });

  it("geriye oynanan veya ceza sahasına ulaşmayan topu saymaz", () => {
    expect(isMediumMoment(action("pass", "home", 95, 90))).toBe(false);
    expect(isMediumMoment(action("pass", "home", 60, 80))).toBe(false);
    expect(isMediumMoment(action("dribble", "away", 10, 18))).toBe(false);
    expect(isMediumMoment(action("pass", "away", 40, 30))).toBe(false);
  });

  it("başka eylem türlerini saymaz", () => {
    expect(isMediumMoment(action("tackle", "home", 70, 90))).toBe(false);
    expect(isMediumMoment(action("interception", "away", 30, 15))).toBe(false);
  });
});
