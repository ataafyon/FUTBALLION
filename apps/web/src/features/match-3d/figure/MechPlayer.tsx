
"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D } from "three";
import { createFigure, visitFigure, type MechPose, type MechRole } from "./model";

export type { MechPose, MechRole } from "./model";

/** Ayak tabanı Y=0, ön yüz +Z. Poz açıları radyan cinsinden, yerel X eksenindedir. */
export interface MechPlayerProps {
  color: string;
  goalkeeperColor?: string;
  secondary: string;
  number?: number;
  pose?: Readonly<Partial<MechPose>>;
  readPose?: () => Readonly<Partial<MechPose>> | undefined;
  role?: MechRole;
}

const geometry = new BoxGeometry();
const material = new MeshLambertMaterial();
const restPose = {};

function getFinishes(role: MechRole, color: string, secondary: string, goalkeeperColor?: string) {
  const tokens = getComputedStyle(document.documentElement);
  const brand = (name: string) => tokens.getPropertyValue(`--color-brand-${name}`).trim();

  const teamColor = new Color(color);
  const green = new Color(brand("green"));
  const keeper = goalkeeperColor ? new Color(goalkeeperColor)
    : teamColor.equals(green) ? new Color(brand("lime")) : green;

  return {
    primary: role === "referee" ? new Color(brand("charcoal")) : role === "goalkeeper" ? keeper : teamColor,
    secondary: new Color(role === "player" ? secondary : brand(role === "referee" ? "charcoal" : "deep")),
    metal: new Color(brand("silver")),
    dark: new Color(brand("charcoal")),
    glove: new Color(brand("silver")),
  };
}

export const MechPlayer = memo(function MechPlayer({ color, secondary, number, pose = restPose, readPose, role = "player", goalkeeperColor }: MechPlayerProps) {
  const meshRef = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const figure = useMemo(() => {
    const root = createFigure(role, number);
    let count = 0;
    visitFigure(root, restPose, (joint) => { count += joint.parts.length; });
    return { root, count };
  }, [role, number]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const finishes = getFinishes(role, color, secondary, goalkeeperColor);
    let index = 0;
    visitFigure(figure.root, restPose, (joint) => {
      for (const part of joint.parts) mesh.setColorAt(index++, finishes[part.finish]);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [figure, role, color, secondary, goalkeeperColor, invalidate]);

  const writePose = useMemo(() => {
    const local = new Matrix4();
    const world = new Matrix4();
    const transform = new Object3D();
    const joints: { angle: keyof MechPose | undefined; at: Parameters<Matrix4["setPosition"]>; matrix: Matrix4; parent?: Matrix4; parts: Matrix4[] }[] = [];
    const parents: Matrix4[] = [];
    visitFigure(figure.root, restPose, (joint, _, depth) => {
      const matrix = new Matrix4();
      parents[depth] = matrix;
      const parts = joint.parts.map((part) => {
        transform.position.set(...part.at);
        transform.scale.set(...part.size);
        transform.updateMatrix();
        return transform.matrix.clone();
      });
      joints.push({ angle: joint.angle, at: [...joint.at], matrix, parent: parents[depth - 1], parts });
    });

    let previous: Readonly<Partial<MechPose>> | undefined;
    let previousMesh: InstancedMesh | undefined;
    return (mesh: InstancedMesh, next: Readonly<Partial<MechPose>>) => {
      if (previous === next && previousMesh === mesh) return false;
      previous = next;
      previousMesh = mesh;
      let index = 0;
      for (const { angle, at, matrix, parent, parts } of joints) {
        const radians = angle ? next[angle] : undefined;
        local.makeRotationX(radians !== undefined && Number.isFinite(radians) ? radians : 0);
        local.setPosition(...at);
        if (parent) matrix.multiplyMatrices(parent, local);
        else matrix.copy(local);
        for (const part of parts) mesh.setMatrixAt(index++, world.multiplyMatrices(matrix, part));
      }
      mesh.instanceMatrix.needsUpdate = true;
      return true;
    };
  }, [figure]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    writePose(mesh, pose);
    if (!readPose) mesh.computeBoundingSphere();
    invalidate();
  }, [writePose, pose, readPose, invalidate]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (mesh && readPose) writePose(mesh, readPose() ?? pose);
  }, -1);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, figure.count]}
      frustumCulled={!readPose}
      instanceMatrix-usage={DynamicDrawUsage}
    />
  );
});
