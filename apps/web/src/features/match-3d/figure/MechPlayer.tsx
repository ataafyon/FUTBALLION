
"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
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

export function MechPlayer({ color, secondary, number, pose = restPose, role = "player", goalkeeperColor }: MechPlayerProps) {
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

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const jointLocal = new Matrix4();
    const partLocal = new Object3D();
    const partWorld = new Matrix4();
    const joints: Matrix4[] = [];
    let index = 0;

    visitFigure(figure.root, pose, (joint, angle, depth) => {
      const world = (joints[depth] ??= new Matrix4());
      jointLocal.makeRotationX(angle).setPosition(...joint.at);
      if (depth === 0) world.copy(jointLocal);
      else world.multiplyMatrices(joints[depth - 1], jointLocal);

      for (const part of joint.parts) {
        partLocal.position.set(...part.at);
        partLocal.scale.set(...part.size);
        partLocal.updateMatrix();
        mesh.setMatrixAt(index++, partWorld.multiplyMatrices(world, partLocal.matrix));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [figure, pose, invalidate]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, figure.count]}
      instanceMatrix-usage={DynamicDrawUsage}
    />
  );
}
