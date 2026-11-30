"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import type { Group } from "three";
import { usePlayerMeshQuality } from "../scene/PlayerMeshes";
import { createFigureBatches, type FigureActor, type FigurePlacement } from "./batches";

export function FigureBatch({ actors, readPlacements }: {
  actors: readonly FigureActor[];
  readPlacements: () => readonly FigurePlacement[];
}) {
  const group = useRef<Group>(null);
  const batch = useRef<ReturnType<typeof createFigureBatches>>(null);
  const { lowQuality, shadowColor } = usePlayerMeshQuality();
  const invalidate = useThree((state) => state.invalidate);
  const read = useRef(readPlacements);

  useLayoutEffect(() => { read.current = readPlacements; }, [readPlacements]);

  useLayoutEffect(() => {
    const parent = group.current!;
    const tokens = getComputedStyle(document.documentElement);
    const next = createFigureBatches(actors, lowQuality, {
      charcoal: shadowColor || tokens.getPropertyValue("--color-brand-charcoal").trim(),
      silver: tokens.getPropertyValue("--color-brand-silver").trim(),
    }, document.createElement("canvas"));
    parent.add(...next.meshes);
    batch.current = next;
    invalidate();
    return () => {
      batch.current = null;
      parent.remove(...next.meshes);
      next.dispose();
    };
  }, [actors, invalidate, lowQuality, shadowColor]);

  useFrame(() => batch.current?.update(read.current()), -1);
  return <group ref={group} />;
}
