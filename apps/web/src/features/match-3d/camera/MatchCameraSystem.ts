import { Box3, Mesh, OrthographicCamera, PerspectiveCamera, Raycaster, Vector3, type Scene } from "three";
import { BROADCAST_FOV, MATCH_FOV, MOBILE_BROADCAST_FOV, mobileBroadcastPosition, overheadBounds, type CameraFrame, type CameraVector } from "./camera-path";

const decorNames = new Set(["AdvertisingBoard", "StadiumStand", "StadiumRoof", "StadiumCrowd",
  "TeamBench", "PlayerTunnel", "StadiumScoreboard"]);

export function cameraObstructions(meshes: Mesh[], position: Vector3, targets: readonly Vector3[]) {
  const hidden = new Set<Mesh>();
  const ray = new Raycaster();
  const bounds = new Box3();
  for (const mesh of meshes) {
    if (mesh.geometry.type !== "BoxGeometry" || "isInstancedMesh" in mesh) continue;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld).expandByScalar(0.25);
    if (bounds.containsPoint(position)) hidden.add(mesh);
  }
  for (const target of targets) {
    ray.ray.direction.subVectors(target, position).normalize();
    ray.ray.origin.copy(position).addScaledVector(ray.ray.direction, -0.35);
    ray.far = ray.ray.origin.distanceTo(target) - 0.03;
    for (const hit of ray.intersectObjects(meshes, false)) hidden.add(hit.object as Mesh);
  }
  return hidden;
}

export function applyMatchCamera(camera: PerspectiveCamera | OrthographicCamera, frame: CameraFrame,
  aspect: number, portrait: boolean, ball: CameraVector) {
  const { mode, pose } = frame;
  const mobile = portrait && mode === "broadcast";
  const adjusted = mobile ? mobileBroadcastPosition(pose.position) : pose;
  camera.position.set(...adjusted.position);
  camera.up.set(0, mode === "overhead" ? 0 : 1, mode === "overhead" ? -1 : 0);
  camera.lookAt(...(mobile ? adjusted.target : pose.target));
  if (camera instanceof OrthographicCamera) {
    Object.assign(camera, overheadBounds(aspect));
  } else {
    camera.aspect = aspect;
    camera.fov = mobile ? MOBILE_BROADCAST_FOV : mode === "broadcast" ? BROADCAST_FOV : MATCH_FOV;
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  if (mode === "overhead" || frame.cue) return;
  const projected = new Vector3(...ball).project(camera);
  if (projected.z < -1 || projected.z > 1 || Math.max(Math.abs(projected.x), Math.abs(projected.y)) > 0.7) {
    camera.lookAt(...ball);
    camera.updateMatrixWorld();
  }
}

export function createMatchCameraSystem() {
  const overhead = new OrthographicCamera(-1, 1, 1, -1, 0.15, 300);
  const perspective = new PerspectiveCamera(MATCH_FOV, 1, 0.15, 300);
  const hidden = new Set<Mesh>();
  function restore() {
    for (const mesh of hidden) mesh.visible = true;
    hidden.clear();
  }
  return {
    restore,
    update(scene: Scene, frame: CameraFrame, aspect: number, portrait: boolean, ball: CameraVector) {
      const camera = frame.mode === "overhead" ? overhead : perspective;
      applyMatchCamera(camera, frame, aspect, portrait, ball);
      const decor: Mesh[] = [];
      scene.traverse((object) => {
        if (!decorNames.has(object.name)) return;
        object.updateWorldMatrix(true, true);
        object.traverse((part) => {
          if (part instanceof Mesh && (part.visible || hidden.has(part))) decor.push(part);
        });
      });
      const target = camera.getWorldDirection(new Vector3()).multiplyScalar(camera.position.distanceTo(new Vector3(...frame.pose.target)))
        .add(camera.position);
      const blocked = cameraObstructions(decor, camera.position,
        frame.cue ? [target] : [target, new Vector3(...ball)]);
      restore();
      for (const mesh of blocked) {
        mesh.visible = false;
        hidden.add(mesh);
      }
      return camera;
    },
  };
}
