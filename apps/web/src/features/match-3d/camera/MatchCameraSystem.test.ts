import { BoxGeometry, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { expect, it } from "vitest";
import { cameraObstructions } from "./MatchCameraSystem";
import { parseCameraPreference } from "./camera-preference";

it("yalnızca görüşü kapatan ve kameraya temas eden dekoru bulur", () => {
  const box = (x: number, y: number, z: number) => {
    const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    mesh.position.set(x, y, z);
    mesh.updateMatrixWorld();
    return mesh;
  };
  const wall = box(0, 0, 4);
  const side = box(4, 0, 4);
  const behind = box(0, 0, -4);
  const touching = box(0.5, 0, 8);
  expect(cameraObstructions([wall, side, behind, touching], new Vector3(0, 0, 8), [new Vector3()]))
    .toEqual(new Set([touching, wall]));
});

it("geçerli tercihleri yükler ve bozuk kayıtları varsayılana döndürür", () => {
  expect(parseCameraPreference('{"mode":"behind-goal","autoGoal":false,"goalEnd":-1}'))
    .toEqual({ mode: "behind-goal", autoGoal: false, goalEnd: -1, behindPlayer: false });
  for (const raw of [null, "?", "null", '{"mode":"unknown"}']) {
    expect(parseCameraPreference(raw).mode).toBe("broadcast");
  }
});
