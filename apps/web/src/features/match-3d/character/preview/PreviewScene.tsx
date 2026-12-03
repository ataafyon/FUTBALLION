"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { AnimationMixer, SkeletonHelper, Vector3, type OrthographicCamera, type PerspectiveCamera } from "three";
import { characterClips, type CharacterClip } from "../animation-clips";
import type { Lod } from "../base-mesh";
import type { PreviewConfiguration } from "./configuration";
import { createPreviewModel } from "./model";

export const angles = {
  "Ön": [0, 0.9, 4], "3/4 ön": [-2.8, 1.28, 2.8], "Sağ": [-4, 0.9, 0],
  "3/4 arka": [-2.8, 1.28, -2.8], "Arka": [0, 0.9, -4], "Sol": [4, 0.9, 0],
  "Üst": [0, 4.9, 0.0001],
} as const;
export type CameraCommand = keyof typeof angles | "Yakınlaştır" | "Uzaklaştır" | "Sola döndür" | "Sağa döndür";
const target = new Vector3(0, 0.9, 0);
const up = new Vector3(0, 1, 0);

function setZoom(camera: OrthographicCamera | PerspectiveCamera, zoom: number) {
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
}

function CameraPosition({ command }: { command: { action: CameraCommand } }) {
  const { camera, invalidate } = useThree();
  useLayoutEffect(() => {
    const { action } = command;
    if (action === "Yakınlaştır" || action === "Uzaklaştır") {
      const factor = action === "Yakınlaştır" ? 0.83 : 1.2;
      if ("isOrthographicCamera" in camera) {
        setZoom(camera, Math.min(300, Math.max(55, camera.zoom / factor)));
      } else {
        camera.position.sub(target).multiplyScalar(factor).clampLength(2, 8).add(target);
      }
    } else if (action === "Sola döndür" || action === "Sağa döndür") {
      const step = action === "Sola döndür" ? -Math.PI / 12 : Math.PI / 12;
      camera.position.sub(target).applyAxisAngle(up, step).add(target);
    } else {
      const [x, y, z] = angles[action];
      camera.position.set(x, y, z);
      setZoom(camera, "isOrthographicCamera" in camera ? 130 : 1);
    }
    camera.lookAt(target);
    invalidate();
  }, [camera, command, invalidate]);
  return null;
}

interface Props {
  config: PreviewConfiguration;
  lod: Lod;
  clip: CharacterClip;
  playing: boolean;
  wireframe: boolean;
  skeleton: boolean;
  orthographic: boolean;
  command: { action: CameraCommand };
}

function Model({ config, lod, clip, playing, wireframe, skeleton }: Omit<Props, "orthographic" | "command">) {
  const invalidate = useThree((state) => state.invalidate);
  const model = useMemo(() => createPreviewModel(config, lod), [config, lod]);
  const mixer = useMemo(() => new AnimationMixer(model.mesh), [model]);
  const helper = useMemo(() => {
    const lines = new SkeletonHelper(model.mesh);
    for (const material of [lines.material].flat()) material.depthTest = false;
    lines.renderOrder = 1;
    return lines;
  }, [model]);
  useLayoutEffect(() => {
    const action = mixer.clipAction(characterClips[clip]).play();
    mixer.update(0);
    invalidate();
    return () => { action.stop(); };
  }, [clip, invalidate, mixer]);
  useLayoutEffect(() => {
    model.setWireframe(wireframe);
    invalidate();
  }, [invalidate, model, wireframe]);
  useEffect(() => () => {
    helper.dispose();
    mixer.uncacheRoot(model.mesh);
    model.dispose();
  }, [helper, mixer, model]);
  useFrame((_, delta) => { if (playing) mixer.update(Math.min(delta, 0.05)); });
  return <><primitive object={model.mesh} /><primitive object={helper} visible={skeleton} /></>;
}

export function PreviewScene({ orthographic, command, ...model }: Props) {
  return (
    <Canvas key={String(orthographic)} orthographic={orthographic}
      camera={orthographic ? { zoom: 130 } : { fov: 41 }} dpr={[1, 1.5]}
      frameloop={model.playing ? "always" : "demand"}
      aria-label="Üç boyutlu oyuncu figürü"
      fallback={<p className="p-4">Bu tarayıcı üç boyutlu görünümü desteklemiyor.</p>}>
      <hemisphereLight intensity={1.6} />
      <directionalLight position={[-3, 5, 4]} intensity={2.1} />
      <directionalLight position={[2, 2, -4]} intensity={1} />
      <Model {...model} />
      <CameraPosition command={command} />
      <OrbitControls target={target} enablePan={false} minDistance={2} maxDistance={8} minZoom={55} maxZoom={300} />
    </Canvas>
  );
}
