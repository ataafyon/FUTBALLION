"use client";

// Maçta ve önizlemede karakterleri çizer. Eski FigureBatch ile aynı arayüz (actors + readPlacements),
// böylece sahneler aynı veriyle yeni karaktere geçer.
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3, type Group } from "three";
import type { FigureActor, FigurePlacement } from "../figure/batches";
import { shadowGeometry } from "../figure/geometry";
import { usePlayerMeshQuality } from "../scene/PlayerMeshes";
import { characterConfigFor, type CharacterRole, type KitConfig } from "./config";
import { characterGeometry, colorsFor, createCharacter, printFor, type Character } from "./factory";
import { applyCharacterAnimation, applyPreviewPose, type CharacterAnimation } from "./animation-controller";
import type { FootPlants } from "./foot-lock";
import type { Lod } from "./base-mesh";
import { CharacterLODManager, shouldAnimateCharacter } from "./lod-manager";
import { assignPaletteRow, createPaletteAtlas } from "./palette-atlas";
import { DIM } from "./dims";
import { CHARACTER_CALL_BUDGET } from "../quality/character-budget";

export interface CharacterPlacement extends FigurePlacement {
  animation?: CharacterAnimation | (() => CharacterAnimation);
  animationTime?: number;
  timeline?: object;
}

const ROLE: Record<FigureActor["role"], CharacterRole> = { player: "player", goalkeeper: "goalkeeper", referee: "referee" };
/** K-2: ayrıntılı rol (kaptan, yan hakem, teknik direktör…) ve forma ayrıntıları (desen, numara rengi, arma). */
export type CharacterActor = FigureActor & { characterRole?: CharacterRole; seated?: boolean; kit?: Partial<KitConfig> };

export function CharacterBatch({ actors, readPlacements, adaptive = false }: {
  actors: readonly CharacterActor[];
  readPlacements: () => readonly CharacterPlacement[];
  adaptive?: boolean;
}) {
  const group = useRef<Group>(null);
  const characters = useRef<(Character & { body: ReturnType<typeof characterConfigFor>["body"]; lod?: Lod; seated?: boolean })[]>([]);
  const gait = useRef(new WeakMap<Character, { plants: FootPlants; time: number; timeline?: object }>());
  const shadow = useRef<InstancedMesh | null>(null);
  const { lowQuality, shadowColor } = usePlayerMeshQuality();
  const invalidate = useThree((state) => state.invalidate);
  const read = useRef(readPlacements);
  const lodManager = useRef(new CharacterLODManager());
  const world = useRef(new Vector3());
  const frame = useRef(0);
  const calls = useRef({ main: 0, shadows: 0 });
  const get = useThree((state) => state.get);

  useLayoutEffect(() => { read.current = readPlacements; }, [readPlacements]);

  useLayoutEffect(() => {
    const parent = group.current!;
    const tokens = getComputedStyle(document.documentElement);
    const theme = {
      charcoal: shadowColor || tokens.getPropertyValue("--color-brand-charcoal").trim() || "#0e0f14",
      silver: tokens.getPropertyValue("--color-brand-silver").trim() || "#c9d1d9",
      lime: tokens.getPropertyValue("--color-brand-lime").trim() || "#a6ff4d",
    };
    const lod = lowQuality ? 1 : 0;
    const configs = actors.map((actor) => characterConfigFor({
        id: actor.id, number: actor.number, role: actor.characterRole ?? ROLE[actor.role],
        kit: { primary: actor.color || theme.charcoal, secondary: actor.secondary || theme.charcoal, ...actor.kit },
    }));
    const { material, atlas, printAtlas } = createPaletteAtlas(
      configs.map((config) => colorsFor(config, theme)),
      configs.map((config) => printFor(config)),
    );
    let before = 0;
    const measureBefore = (renderer: ReturnType<typeof get>["gl"]) => { before = renderer.info.render.calls; };
    const measureMain = (renderer: ReturnType<typeof get>["gl"]) => { calls.current.main += renderer.info.render.calls - before; };
    const measureShadow = (renderer: ReturnType<typeof get>["gl"]) => { calls.current.shadows += renderer.info.render.calls - before; };
    const next = configs.map((config, index) => {
      const character = createCharacter(config, lod, material);
      assignPaletteRow(character.mesh.skeleton, index);
      character.mesh.castShadow = !lowQuality;
      character.mesh.visible = false;
      character.mesh.onBeforeRender = character.mesh.onBeforeShadow = measureBefore;
      character.mesh.onAfterRender = measureMain;
      character.mesh.onAfterShadow = measureShadow;
      parent.add(character.mesh);
      return { ...character, body: config.body, seated: actors[index]?.seated };
    });
    // Düşük kalitede gerçek gölge yerine zemin lekesi.
    const disc = (adaptive || lowQuality) && actors.length ? new InstancedMesh(shadowGeometry,
      new MeshBasicMaterial({ color: theme.charcoal, transparent: true, opacity: 0.32, depthWrite: false }), actors.length) : null;
    if (disc) {
      disc.instanceMatrix.setUsage(DynamicDrawUsage);
      disc.frustumCulled = false;
      disc.onBeforeRender = measureBefore;
      disc.onAfterRender = measureMain;
      parent.add(disc);
    }
    characters.current = next;
    shadow.current = disc;
    const { scene, gl } = get();
    const afterRender = scene.onAfterRender;
    if (adaptive) {
      scene.onAfterRender = (...args) => {
        afterRender.apply(scene, args);
        const { main, shadows } = calls.current;
        gl.domElement.dataset.characterDrawCalls = String(main + shadows);
        gl.domElement.dataset.characterShadowCalls = String(shadows);
      };
    }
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
      material.dispose();
      atlas.dispose();
      printAtlas.dispose();
      if (adaptive) {
        scene.onAfterRender = afterRender;
        delete gl.domElement.dataset.characterDrawCalls;
        delete gl.domElement.dataset.characterShadowCalls;
      }
    };
  }, [actors, adaptive, get, invalidate, lowQuality, shadowColor]);

  const spot = useRef(new Matrix4());
  useFrame(({ camera, gl, size, frameloop }) => {
    const placements = read.current();
    const parent = group.current!;
    const discs = shadow.current;
    const useDiscs = lowQuality || (adaptive && !gl.shadowMap.enabled);
    const shadowCandidates: { mesh: Character["mesh"]; distance: number }[] = [];
    let discCount = 0;
    frame.current++;
    calls.current.main = calls.current.shadows = 0;
    if (adaptive) {
      lodManager.current.beginFrame(camera, size.height);
      parent.updateWorldMatrix(true, false);
    }
    characters.current.forEach((character, index) => {
      const { mesh, bones, body } = character;
      const place = placements[index];
      const wasVisible = mesh.visible;
      const sample = place && adaptive
        ? lodManager.current.sample(world.current.set(place.x, place.y, place.z).applyMatrix4(parent.matrixWorld), character.lod)
        : undefined;
      mesh.visible = !!place && (sample?.visible ?? true);
      mesh.castShadow = !adaptive && !lowQuality;
      if (!place || !mesh.visible) return;
      const lod = character.seated ? 2 : sample ? (Math.max(lowQuality ? 1 : 0, sample.lod) as Lod) : lowQuality ? 1 : 0;
      const changedLod = lod !== character.lod;
      if (changedLod) mesh.geometry = characterGeometry(lod);
      character.lod = lod;
      mesh.position.set(place.x, place.y + (character.seated ? 0.54 - DIM.hipY * body.height : 0), place.z);
      mesh.rotation.y = place.yaw;
      if (sample && !useDiscs) shadowCandidates.push({ mesh, distance: sample.distance });
      if (useDiscs) discs?.setMatrixAt(discCount++, spot.current.makeTranslation(place.x, 0.02, place.z));
      const previous = gait.current.get(character);
      const gap = previous && place.animationTime !== undefined ? place.animationTime - previous.time : Infinity;
      const continuous = wasVisible && previous?.timeline === place.timeline && gap >= 0 && gap <= 100;
      const refresh = !wasVisible || changedLod || frameloop === "demand"
        || (!!previous && (previous.timeline !== place.timeline || gap < 0));
      if (adaptive && !shouldAnimateCharacter(true, lod, frame.current, index, refresh)) return;
      if (place.animation && place.animationTime !== undefined) {
        const animation = typeof place.animation === "function" ? place.animation() : place.animation;
        const plants = applyCharacterAnimation(bones, body, animation, continuous ? previous?.plants : undefined);
        gait.current.set(character, { plants, time: place.animationTime, timeline: place.timeline });
      } else {
        applyPreviewPose(bones, place.pose ?? {});
      }
      if (character.seated) {
        bones.thigh_l.rotation.x = bones.thigh_r.rotation.x = -Math.PI / 2;
        bones.calf_l.rotation.x = bones.calf_r.rotation.x = Math.PI / 2;
      }
    });
    shadowCandidates.sort((a, b) => a.distance - b.distance);
    // Tek gölge ışığında her ek gölge bir çizim çağrısıdır.
    for (const { mesh } of shadowCandidates.slice(0, Math.max(0, CHARACTER_CALL_BUDGET - shadowCandidates.length))) {
      mesh.castShadow = true;
    }
    if (discs) {
      discs.count = discCount;
      discs.visible = discCount > 0;
      if (discCount) discs.instanceMatrix.needsUpdate = true;
    }
  }, -0.5);

  return <group ref={group} />;
}
