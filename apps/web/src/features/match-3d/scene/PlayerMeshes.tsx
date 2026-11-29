import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import {
  BoxGeometry, CircleGeometry, DynamicDrawUsage, Group, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshLambertMaterial,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const detailed = new RoundedBoxGeometry(1, 1, 1, 2, 0.38);
const simplified = new RoundedBoxGeometry(1, 1, 1, 1, 0.38);
const shadowGeometry = new CircleGeometry(0.44, 12).rotateX(-Math.PI / 2);

export function PlayerMeshes({ children, lowQuality, shadowColor }: {
  children: ReactNode; lowQuality: boolean; shadowColor: string;
}) {
  const group = useRef<Group>(null);
  const shadows = useRef(new WeakMap<InstancedMesh, Mesh>());
  const material = useRef<MeshBasicMaterial>(null);

  useFrame(() => {
    group.current?.traverse((object) => {
      // MechPlayer, parçaları dinamik matrislerle tek bir Lambert ağına yazar.
      if (!(object instanceof InstancedMesh) || !(object.geometry instanceof BoxGeometry)
        || !(object.material instanceof MeshLambertMaterial)
        || object.instanceMatrix.usage !== DynamicDrawUsage) return;

      const geometry = lowQuality ? simplified : detailed;
      if (object.geometry !== geometry) object.geometry = geometry;
      object.castShadow = !lowQuality;

      let shadow = shadows.current.get(object);
      if (lowQuality && !shadow && material.current) {
        shadow = new Mesh(shadowGeometry, material.current);
        shadow.position.y = 0.02;
        object.add(shadow);
        shadows.current.set(object, shadow);
      }
      if (shadow) shadow.visible = lowQuality;
    });
  });

  return (
    <group ref={group}>
      <meshBasicMaterial ref={material} attach={() => undefined} color={shadowColor}
        transparent opacity={0.32} depthWrite={false} />
      {children}
    </group>
  );
}
