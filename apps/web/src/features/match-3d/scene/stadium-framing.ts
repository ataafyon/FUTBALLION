import type { CameraFrame } from "../camera/camera-path";
import { PITCH_LENGTH, PITCH_WIDTH } from "./geometry";
import { rowAt, rowCount } from "../stadium/stands/layout";

export function frameStadium(frame: CameraFrame, aspect: number, portrait: boolean, rows = rowCount) {
  if (frame.mode === "overhead") {
    const margin = 11 + rowAt(rows - 1).depth;
    const height = Math.max(PITCH_WIDTH + 2 * margin, (PITCH_LENGTH + 2 * margin) / aspect);
    const width = height * aspect;
    return { frame, bounds: { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 } };
  }
  if (frame.mode !== "broadcast" || portrait || frame.cue) return { frame };

  const [x, , z] = frame.pose.target;
  const distance = Math.max(62, frame.pose.position[1] * 1.9);
  const centerX = x * 0.77;
  const centerZ = z * 0.36;
  // Sahanın çaprazından bakarak karşı tribün ve taç çizgisini aynı kadraja al.
  const framed: CameraFrame = { ...frame, pose: {
    position: [centerX - distance * 0.44, distance * 0.29, centerZ + distance * 0.87],
    target: [centerX, 3.2, centerZ],
  } };
  return { frame: framed };
}
