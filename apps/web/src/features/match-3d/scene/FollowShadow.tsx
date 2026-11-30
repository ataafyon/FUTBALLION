import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { DirectionalLight, Vector3 } from "three";
import { CENTER, MIDFIELD } from "./geometry";

const offset = new Vector3(-45, 75, -55);
const direction = offset.clone().normalize();
const right = new Vector3(0, 1, 0).cross(direction).normalize();
const up = direction.clone().cross(right);
const mapSize = 4096;
const width = 60;
const height = 40;

export function FollowShadow({ color }: { color: string }) {
  const light = useRef<DirectionalLight>(null);
  const focus = useRef(new Vector3());
  const ray = useRef(new Vector3());
  useFrame(({ camera, gl }) => {
    const sun = light.current;
    if (!sun || !gl.shadowMap.enabled) return;
    const forward = camera.getWorldDirection(ray.current);
    const distance = camera.position.y / Math.max(0.05, -forward.y);
    const center = focus.current.copy(camera.position).addScaledVector(forward, Math.min(distance, 120));
    center.set(Math.max(-MIDFIELD, Math.min(MIDFIELD, center.x)), 0, Math.max(-CENTER, Math.min(CENTER, center.z)));
    // Gölge ızgarasını tam texel adımlarıyla taşı, kamera hareketinde kenarlar gezinmesin.
    const dx = center.dot(right);
    const dy = center.dot(up);
    center.addScaledVector(right, Math.round(dx * mapSize / width) * width / mapSize - dx);
    center.addScaledVector(up, Math.round(dy * mapSize / height) * height / mapSize - dy);
    sun.target.position.copy(center);
    sun.target.updateMatrixWorld();
    sun.position.copy(center).add(offset);
  });

  return (
    <directionalLight ref={light} position={offset} color={color} intensity={1.65} castShadow
      shadow-mapSize={[mapSize, mapSize]} shadow-camera-left={-width / 2} shadow-camera-right={width / 2}
      shadow-camera-top={height / 2} shadow-camera-bottom={-height / 2} shadow-camera-far={165}
      shadow-bias={-0.00008} shadow-normalBias={0.025} />
  );
}
