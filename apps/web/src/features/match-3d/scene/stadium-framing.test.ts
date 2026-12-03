import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { applyMatchCamera } from "../camera/MatchCameraSystem";
import { getCameraPose, type CameraFrame } from "../camera/camera-path";
import { rim, rowAt } from "../stadium/stands/layout";
import { frameStadium } from "./stadium-framing";

const kickoff = { x: 52.5, y: 34 };
const broadcast: CameraFrame = { mode: "broadcast", timeMs: 0, pose: getCameraPose("broadcast", kickoff) };

describe("stadyum kadrajı", () => {
  it("yayında top, tabela, tünel, çatı ve kulübeye aynı karede yer açar", () => {
    const camera = new PerspectiveCamera();
    applyMatchCamera(camera, frameStadium(broadcast, 2, false).frame, 2, false, [0, 0.11, 0]);
    for (const point of [[0, 0.11, 0], [16, 13.5, -53], [0, 1.4, -41.35], [0, 17, -50], [10, 1.1, -40]]) {
      const projected = new Vector3(...point).project(camera);
      expect(Math.max(Math.abs(projected.x), Math.abs(projected.y))).toBeLessThan(1);
    }
    expect(frameStadium(broadcast, 1.6, true).frame).toBe(broadcast);
  });

  it.each([0.8, 1.6, 2.2])("kuş bakışına en dış tribün sırasını sığdırır (%s)", (aspect) => {
    const overhead: CameraFrame = { ...broadcast, mode: "overhead" };
    const rows = 23;
    const { bounds } = frameStadium(overhead, aspect, false, rows);
    for (const [x, , z] of rim(rowAt(rows - 1).depth + 0.94, 0)) {
      expect(Math.abs(x - kickoff.x)).toBeLessThan(bounds!.right);
      expect(Math.abs(z - kickoff.y)).toBeLessThan(bounds!.top);
    }
  });
});
