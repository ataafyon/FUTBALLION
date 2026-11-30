import { useEffect, useMemo } from "react";
import { CylinderGeometry, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CENTER, GOAL_DEPTH } from "../../scene/geometry";
import { BAR_HEIGHT, goalPosts, POST_OFFSET, POST_RADIUS, ROOF_DEPTH, type GoalLine } from "./goal-layout";
import { GoalNet } from "./GoalNet";

function frameGeometry(line: GoalLine, lowQuality: boolean) {
  const parts: CylinderGeometry[] = [];
  const up = new Vector3(0, 1, 0);
  function tube(from: Vector3, to: Vector3, radius: number) {
    const direction = to.clone().sub(from);
    const part = new CylinderGeometry(radius, radius, direction.length(), lowQuality ? 8 : 12);
    part.applyQuaternion(new Quaternion().setFromUnitVectors(up, direction.normalize()));
    const center = from.clone().lerp(to, 0.5);
    part.translate(center.x, center.y, center.z);
    parts.push(part);
  }

  for (const [, , z] of goalPosts(line)) {
    const side = z - CENTER;
    tube(new Vector3(0, 0, side), new Vector3(0, BAR_HEIGHT, side), POST_RADIUS);
    tube(new Vector3(0, BAR_HEIGHT, side), new Vector3(ROOF_DEPTH, BAR_HEIGHT, side), 0.035);
    tube(new Vector3(ROOF_DEPTH, BAR_HEIGHT, side), new Vector3(GOAL_DEPTH, 0.035, side), 0.035);
    tube(new Vector3(0, 0.035, side), new Vector3(GOAL_DEPTH, 0.035, side), 0.035);
  }
  tube(new Vector3(0, BAR_HEIGHT, -POST_OFFSET), new Vector3(0, BAR_HEIGHT, POST_OFFSET), POST_RADIUS);
  tube(new Vector3(GOAL_DEPTH, 0.035, -POST_OFFSET), new Vector3(GOAL_DEPTH, 0.035, POST_OFFSET), 0.035);
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return geometry;
}

export function Goal({ line, lowQuality }: { line: GoalLine; lowQuality: boolean }) {
  const geometry = useMemo(() => frameGeometry(line, lowQuality), [line, lowQuality]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group position={[line, 0, CENTER]} rotation-y={line === 0 ? Math.PI : 0}>
      <mesh geometry={geometry} castShadow={!lowQuality}>
        <meshStandardMaterial color="white" roughness={0.6} />
      </mesh>
      <GoalNet line={line} lowQuality={lowQuality} />
    </group>
  );
}
