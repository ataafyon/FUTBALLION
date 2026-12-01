import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BoxGeometry, CircleGeometry, Color, DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, SphereGeometry, Vector3, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { useStadiumSettings } from "../StadiumSettings";
import { stadiumQuality } from "../../quality/quality";
import { occupiedSeats, rowCount, standSeats, sections, standPoint, type CrowdDensity, type Supporters } from "./layout";
import type { SeatingProps } from "./StadiumStand";

export type CrowdFrame = { seconds: number; home: number; away: number };

function setCrowdLod(mesh: InstancedMesh, geometry: BufferGeometry, material: MeshBasicMaterial) {
  mesh.geometry = geometry;
  mesh.material = material;
}

function spectatorGeometry(distant: boolean) {
  const head = (distant ? new CircleGeometry(0.11, 6) : new SphereGeometry(0.11, 5, 3)).translate(0, 0.71, 0);
  const torso = (distant ? new PlaneGeometry(0.33, 0.36) : new BoxGeometry(0.33, 0.36, 0.23))
    .translate(0, 0.46, 0);
  const geometry = mergeGeometries([head, torso])!;
  head.dispose();
  torso.dispose();
  return geometry;
}

function spectatorMaterial(distant: boolean, side: Supporters, cue: { value: Vector3 }) {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  material.customProgramCacheKey = () => `stadium-crowd-${distant}-${side}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.crowdFrame = cue;
    shader.vertexShader = "uniform vec3 crowdFrame; varying float vSpectatorHeight;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", `
        #include <begin_vertex>
        vSpectatorHeight = position.y;
        vec4 seat = modelMatrix * instanceMatrix[3];
        vec3 toward = cameraPosition - seat.xyz;
        float phase = seat.x * 1.31 + seat.z * 0.76;
        float seconds = crowdFrame.x;
        ${distant ? `
          seconds = floor(seconds * 6.0) / 6.0;
          vec3 right = vec3(toward.z, 0.0, -toward.x);
          right /= max(length(right), 0.001);
          transformed = vec3(dot(right, instanceMatrix[0].xyz) * position.x, position.y,
            dot(right, instanceMatrix[2].xyz) * position.x);
        ` : ""}
        float lift = crowdFrame.${side === "home" ? "y" : "z"};
        transformed.y += lift * (0.92 + 0.08 * sin(phase));
        transformed.x += sin(seconds * 2.4 + phase) * 0.027 * position.y;
      `);
    shader.fragmentShader = "varying float vSpectatorHeight;\n" + shader.fragmentShader
      .replace("#include <color_fragment>", `
        #include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.51, 0.43, 0.36),
          step(0.641, vSpectatorHeight) * 0.94);
      `);
  };
  return material;
}

export function StadiumCrowd({ seats, colors, teamColors, lowQuality, density, readFrame }: SeatingProps & {
  lowQuality: boolean;
  density: CrowdDensity;
  readFrame?: () => CrowdFrame;
}) {
  const config = useStadiumSettings();
  const rows = config?.structure.rows ?? rowCount;
  const quality = config ? stadiumQuality[config.quality] : undefined;
  const lod = quality?.crowdLod ?? (lowQuality ? 0 : 44);
  const ratio = quality?.crowdRatio ?? 1;
  const crowd = useMemo(() => {
    const cue = { value: new Vector3() };
    const near = spectatorGeometry(false);
    const far = spectatorGeometry(true);
    const materials = {
      home: { near: spectatorMaterial(false, "home", cue), far: spectatorMaterial(true, "home", cue) },
      away: { near: spectatorMaterial(false, "away", cue), far: spectatorMaterial(true, "away", cue) },
    };
    const filled = occupiedSeats(rows === rowCount ? seats : standSeats(lowQuality, rows), density, ratio);
    const groups = lod === 0 ? [filled.filter(({ side }) => side === "home"), filled.filter(({ side }) => side === "away")]
      : sections.map(({ index }) => filled.filter((seat) => seat.section === index));
    const transform = new Object3D();
    const neutral = new Color("#7193b9");
    const teams = [new Color(teamColors?.[0] ?? colors.lime), new Color(teamColors?.[1] ?? colors.silver)];
    const tint = new Color();
    const batches = groups.flatMap((group, index) => {
      if (!group.length) return [];
      const palette = materials[group[0].side];
      const mesh = new InstancedMesh(far, palette.far, group.length);
      group.forEach(({ at, yaw, side, shade }, i) => {
        transform.position.set(...at);
        transform.rotation.y = yaw;
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
        tint.copy(shade < 0.68 ? teams[side === "home" ? 0 : 1] : neutral);
        tint.multiplyScalar(0.52 + shade * 0.46);
        mesh.setColorAt(i, tint);
      });
      mesh.computeBoundingSphere();
      if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.6;
      return [{ mesh, palette, center: new Vector3(...standPoint(index, 0.5, 8, 5)) }];
    });
    return { near, far, materials, cue, batches };
  }, [seats, colors, teamColors, lowQuality, density, rows, ratio, lod]);
  useEffect(() => () => {
    crowd.batches.forEach(({ mesh }) => mesh.dispose());
    crowd.near.dispose();
    crowd.far.dispose();
    Object.values(crowd.materials).forEach(({ near, far }) => { near.dispose(); far.dispose(); });
  }, [crowd]);

  const cameraLocal = useMemo(() => new Vector3(), []);
  useFrame(({ camera, clock }) => {
    const frame = readFrame?.();
    crowd.cue.value.set(frame?.seconds ?? clock.elapsedTime, frame?.home ?? 0, frame?.away ?? 0);
    if (lod === 0) return;
    for (const { mesh, palette, center } of crowd.batches) {
      cameraLocal.copy(camera.position);
      mesh.worldToLocal(cameraLocal);
      const close = cameraLocal.distanceToSquared(center) < lod ** 2;
      setCrowdLod(mesh, close ? crowd.near : crowd.far, close ? palette.near : palette.far);
    }
  });
  return <group name="StadiumCrowd">{crowd.batches.map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />)}</group>;
}
