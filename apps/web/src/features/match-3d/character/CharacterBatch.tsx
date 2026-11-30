"use client";

// Maçta ve önizlemede karakterleri çizer. Eski FigureBatch ile aynı arayüz (actors + readPlacements),
// böylece sahneler aynı veriyle yeni karaktere geçer.
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, type Group } from "three";
import type { FigureActor, FigurePlacement } from "../figure/batches";
import { shadowGeometry } from "../figure/geometry";
import { usePlayerMeshQuality } from "../scene/PlayerMeshes";
import { characterConfigFor, type CharacterRole } from "./config";
import { colorsFor, createCharacter, type Character } from "./factory";
import { applyCharacterAnimation, applyPreviewPose, type CharacterAnimation } from "./animation-controller";
import type { FootPlants } from "./foot-lock";

export interface CharacterPlacement extends FigurePlacement {
  animation?: CharacterAnimation;
  animationTime?: number;
  timeline?: object;
}

const ROLE: Record<FigureActor["role"], CharacterRole> = { player: "player", goalkeeper: "goalkeeper", referee: "referee" };

export function CharacterBatch({ actors, readPlacements }: {
  actors: readonly FigureActor[];
  readPlacements: () => readonly CharacterPlacement[];
}) {
  const group = useRef<Group>(null);
  const characters = useRef<(Character & { body: ReturnType<typeof characterConfigFor>["body"] })[]>([]);
  const gait = useRef(new WeakMap<Character, { plants: FootPlants; time: number; timeline?: object }>());
  const shadow = useRef<InstancedMesh | null>(null);
  const { lowQuality, shadowColor } = usePlayerMeshQuality();
  const invalidate = useThree((state) => state.invalidate);
  const read = useRef(readPlacements);

  useLayoutEffect(() => { read.current = readPlacements; }, [readPlacements]);

  useLayoutEffect(() => {
    const parent = group.current!;
    const tokens = getComputedStyle(document.documentElement);
    const theme = {
      charcoal: shadowColor || tokens.getPropertyValue("--color-brand-charcoal").trim() || "#0e0f14",
      silver: tokens.getPropertyValue("--color-brand-silver").trim() || "#c9d1d9",
    };
    const lod = lowQuality ? 1 : 0;
    const next = actors.map((actor) => {
      const config = characterConfigFor({
        id: actor.id, number: actor.number, role: ROLE[actor.role],
        kit: { primary: actor.color || theme.charcoal, secondary: actor.secondary || theme.charcoal },
      });
      const character = createCharacter(config, lod, colorsFor(config, theme));
      character.mesh.castShadow = !lowQuality;
      parent.add(character.mesh);
      return { ...character, body: config.body };
    });
    // Düşük kalitede gerçek gölge yerine zemin lekesi.
    const disc = lowQuality && actors.length ? new InstancedMesh(shadowGeometry,
      new MeshBasicMaterial({ color: theme.charcoal, transparent: true, opacity: 0.32, depthWrite: false }), actors.length) : null;
    if (disc) {
      disc.instanceMatrix.setUsage(DynamicDrawUsage);
      disc.frustumCulled = false;
      parent.add(disc);
    }
    characters.current = next;
    shadow.current = disc;
    invalidate();
    return () => {
      for (const { mesh } of next) {
        parent.remove(mesh);
        mesh.skeleton.dispose();
      }
      if (disc) {
        parent.remove(disc);
        disc.dispose();
        (disc.material as MeshBasicMaterial).dispose();
      }
      characters.current = [];
      shadow.current = null;
    };
  }, [actors, invalidate, lowQuality, shadowColor]);

  const spot = useRef(new Matrix4());
  useFrame(() => {
    const placements = read.current();
    characters.current.forEach((character, index) => {
      const { mesh, bones, body } = character;
      const place = placements[index];
      if (!place) return;
      mesh.position.set(place.x, place.y, place.z);
      mesh.rotation.y = place.yaw;
      if (place.animation && place.animationTime !== undefined) {
        const previous = gait.current.get(character);
        const gap = previous ? place.animationTime - previous.time : Infinity;
        const plants = applyCharacterAnimation(bones, body, place.animation,
          previous?.timeline === place.timeline && gap >= 0 && gap <= 100 ? previous?.plants : undefined);
        gait.current.set(character, { plants, time: place.animationTime, timeline: place.timeline });
      } else {
        applyPreviewPose(bones, place.pose ?? {});
      }
      shadow.current?.setMatrixAt(index, spot.current.makeTranslation(place.x, 0.02, place.z));
    });
    if (shadow.current) shadow.current.instanceMatrix.needsUpdate = true;
  }, -1);

  return <group ref={group} />;
}
