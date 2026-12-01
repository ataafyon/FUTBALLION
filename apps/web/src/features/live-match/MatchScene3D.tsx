"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { kitColors } from "@futballion/kits";
import { positionsAt } from "@futballion/match-motion";
import { actionAt, type MatchScript } from "@futballion/match-script";
import { memo, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Mesh, type Group, type MeshBasicMaterial } from "three";
import { advanceCameraFrame, BROADCAST_POSITION, type CameraContext, type CameraFrame, type CameraMode } from "../match-3d/camera/camera-path";
import { CharacterBatch, type CharacterActor, type CharacterPlacement } from "../match-3d/character/CharacterBatch";
import { neutralAnimation } from "../match-3d/character/animation-controller";
import type { QualityPreference } from "../match-3d/quality/quality";
import { pitchPixelRatio } from "../match-3d/quality/render-quality";
import { CENTER, MIDFIELD, PITCH_WIDTH } from "../match-3d/scene/geometry";
import { benchActor, benchCharacters } from "../match-3d/scene/bench-characters";
import { PitchScene } from "../match-3d/scene/PitchScene";
import { showNetImpact } from "../match-3d/stadium/goal/GoalNet";
import { createFrameQuality, sampleFrame } from "./lib/frame-quality";
import { labelHeights, labelText, nearestHolder, selectLabels, type LabelMode } from "./lib/labels";
import { BALL_RADIUS, ballRelease, officialAnimation, playerAnimationFrame, playerFacing, prepareGoalStaging, stagedBallAt, stagedGoalAt } from "./lib/staging";

type Props = {
  script: MatchScript;
  readPosition: () => number;
  pausedPosition?: number;
  mode: CameraMode;
  preference: QualityPreference;
  fpsOutput: RefObject<HTMLOutputElement | null>;
  /** Oyuncu adları (GÖR-24): Kapalı / Top sahibi / Herkes. */
  labelMode: LabelMode;
};

function FrameQuality({ preference, fpsOutput, playing, mobile }: Pick<Props, "preference" | "fpsOutput"> & {
  playing: boolean; mobile: boolean;
}) {
  const get = useThree((state) => state.get);
  const sampler = useRef<((delta: number) => void) | null>(null);
  useLayoutEffect(() => {
    const { gl, scene } = get();
    function setShadows(enabled: boolean) {
      if (gl.shadowMap.enabled === enabled) return;
      gl.shadowMap.enabled = enabled;
      // Three, önbellekteki malzemelerin gölge programını yeniden seçsin.
      scene.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        const materials = object.material;
        if (Array.isArray(materials)) {
          for (const material of materials) material.needsUpdate = true;
        } else {
          materials.needsUpdate = true;
        }
      });
    }
    // PitchScene ayarı değiştiğinde Canvas, alt bileşenlerin efektlerinden önce yapılandırılır.
    if (preference === "high" || preference === "ultra") setShadows(true);
    if (preference === "low") {
      setShadows(false);
    }
    const { enabled } = gl.shadowMap;
    const setResolution = (stage: number) => {
      const dpr = pitchPixelRatio(window.devicePixelRatio, mobile, preference === "low", stage);
      if (get().viewport.dpr !== dpr) get().setDpr(dpr);
    };
    setResolution(0);
    let resumed = false;
    const measurement = createFrameQuality();
    const reset = () => {
      resumed = true;
      measurement.frames = measurement.elapsed = measurement.slow = 0;
    };
    document.addEventListener("visibilitychange", reset);

    function update(delta: number) {
      if (document.hidden || delta <= 0) return;
      if (resumed) {
        resumed = false;
        return;
      }
      const sampled = sampleFrame(measurement, delta * 1000);
      if (!sampled) return;
      if (preference === "auto" && measurement.stage >= 1) setShadows(false);
      if (mobile || preference === "auto") setResolution(measurement.stage);
      if (fpsOutput.current) fpsOutput.current.textContent = Math.round(measurement.fps) + " FPS";
    }

    sampler.current = update;
    return () => {
      sampler.current = null;
      document.removeEventListener("visibilitychange", reset);
      if (preference === "auto") setShadows(enabled);
    };
  }, [get, preference, fpsOutput, mobile]);

  useFrame((_, delta) => {
    if (playing) sampler.current?.(delta);
  });
  return null;
}

const officials = [
  { id: "referee", characterRole: "referee", x: MIDFIELD - 9, y: 0, z: CENTER - 5, yaw: 0 },
  { id: "assistant-referee", characterRole: "assistantReferee", x: MIDFIELD, y: 0, z: PITCH_WIDTH + 0.7, yaw: Math.PI },
  { id: "far-assistant-referee", characterRole: "assistantReferee", x: MIDFIELD + 18, y: 0, z: -0.7, yaw: 0 },
] as const;

const PlayersAndBall = memo(function PlayersAndBall({ script, readPosition, pausedPosition, mode, labelMode, ballColor }: Omit<Props, "preference" | "fpsOutput"> & { ballColor: string }) {
  const invalidate = useThree((state) => state.invalidate);
  const ballRef = useRef<Mesh>(null);
  const scene = useThree((state) => state.scene);
  const goals = useMemo(() => prepareGoalStaging(script), [script]);
  useLayoutEffect(() => () => showNetImpact(scene), [scene]);
  const kits = useMemo(() => kitColors(script.home, script.away), [script.home, script.away]);
  const actors = useMemo<CharacterActor[]>(() => [...script.players.map((player) => {
    const goalkeeper = player.role === "GK";
    const kit = !goalkeeper ? kits[player.side]
      : player.side === "home" ? kits.homeGoalkeeper : kits.awayGoalkeeper;
    return {
      id: player.id, name: player.name, number: player.number,
      role: goalkeeper ? "goalkeeper" as const : "player" as const,
      color: kit.color, secondary: script[player.side].secondaryColor,
    };
  }), ...officials.map(({ id, characterRole }) => ({ id, characterRole, role: "referee" as const, color: "", secondary: "" })),
  ...benchCharacters.map((seat) => {
    const side = seat.side === 0 ? "home" : "away";
    return benchActor(seat, kits[side].color, script[side].secondaryColor);
  })], [script, kits]);
  const placements = useRef<CharacterPlacement[]>([]);
  // Top sahibi halkası ve oyuncu etiketleri (GÖR-24). React'e her karede yazılmaz; doğrudan güncellenir.
  const labelGroups = useRef<(Group | null)[]>([]);
  const labelTags = useRef<(HTMLDivElement | null)[]>([]);
  const ringRef = useRef<Mesh>(null);
  const frame = useRef<{
    script?: MatchScript;
    position: number;
    camera?: CameraFrame;
    action?: ReturnType<typeof actionAt>;
    release?: ReturnType<typeof ballRelease>;
    actor?: ReturnType<typeof positionsAt>["players"][string];
    ball?: ReturnType<typeof stagedBallAt>;
    direction: { x: number; y: number };
    context: CameraContext;
    labelMode?: LabelMode;
  }>({ position: NaN, direction: { x: 0, y: 0 }, context: {} });

  useLayoutEffect(() => {
    invalidate();
  }, [invalidate, script, pausedPosition, mode, labelMode]);

  useFrame(({ camera }, delta) => {
    const position = pausedPosition ?? readPosition();
    const current = frame.current;
    const newScript = current.script !== script;
    const changed = newScript || position !== current.position || current.labelMode !== labelMode;
    if (changed) {
      current.script = script;
      current.position = position;
      current.labelMode = labelMode;
      const action = actionAt(script, position);
      if (newScript || action !== current.action) {
        current.action = action;
        current.release = ballRelease(script, action, true);
      }
      const time = Math.max(0, position);
      const motion = positionsAt(script, time);
      const previousMotion = positionsAt(script, Math.max(0, time - 100));
      const goal = stagedGoalAt(goals, time);
      showNetImpact(scene, goal?.impact);
      const ball = goal?.ball ?? stagedBallAt(script, action, time, motion.ball, current.release);
      current.ball = ball;
      current.actor = action?.actor ? motion.players[action.actor] : undefined;
      ballRef.current?.position.set(ball.x, ball.z + BALL_RADIUS, ball.y);

      for (let i = 0; i < script.players.length; i++) {
        const player = script.players[i];
        const location = motion.players[player.id];
        if (!location) continue;
        const placement = placements.current[i] ??= { x: 0, y: 0, z: 0, yaw: 0 };
        placement.x = location.x;
        placement.y = 0;
        placement.z = location.y;
        placement.yaw = Math.PI / 2 - playerFacing(location);
        placement.animation = () => playerAnimationFrame(action, time, location, player.id,
          action?.side === player.side && action.actor !== player.id, previousMotion.players[player.id]);
        placement.animationTime = time;
        placement.timeline = script;
      }
      const signal = officialAnimation(action, time);
      const official = neutralAnimation("idle", 0);
      if (signal?.weight) {
        official.layers[0]!.weight = 1 - signal.weight;
        official.layers.push(signal);
      }
      officials.forEach((placement, index) => {
        placements.current[script.players.length + index] = {
          ...placement, animation: index < 2 ? official : neutralAnimation("idle", 0), animationTime: time, timeline: script,
        };
      });
      benchCharacters.forEach(({ placement }, index) => {
        placements.current[script.players.length + officials.length + index] = {
          ...placement, animation: () => neutralAnimation("idle", (time / 3000 + index / 8) % 1),
          animationTime: time, timeline: script,
        };
      });
      placements.current.length = actors.length;

      // Kimin etiketi görünecek: aktör ve top sahibi; önemli anlarda şutçu ve kaleci.
      const holder = nearestHolder(ball, motion.players);
      const activeAction = action && time < action.t + action.duration ? action : undefined;
      const shown = new Set(selectLabels(script, activeAction, holder, labelMode));
      const labelled = script.players.filter(({ id }) => shown.has(id) && motion.players[id]);
      const heights = labelHeights(labelled.map(({ id }) => motion.players[id]!));
      script.players.forEach((player, index) => {
        const tag = labelTags.current[index];
        const order = labelled.indexOf(player);
        if (tag) tag.style.display = order >= 0 ? "" : "none";
        const location = motion.players[player.id];
        if (order >= 0 && location) labelGroups.current[index]?.position.set(location.x, heights[order]!, location.y);
      });
      const ring = ringRef.current;
      const holderLocation = holder ? motion.players[holder] : undefined;
      if (ring) {
        ring.visible = Boolean(holderLocation);
        if (holderLocation) {
          ring.position.set(holderLocation.x, 0.03, holderLocation.y);
          const side = script.players.find(({ id }) => id === holder)?.side;
          (ring.material as MeshBasicMaterial).color.set(side ? kits[side].color : ballColor);
        }
      }
    }
    if (!current.ball) return;
    const { action, ball, context, direction } = current;
    const active = action && position < action.t + action.duration ? action : undefined;
    const actor = active ? current.actor : undefined;
    context.actorPosition = actor;
    context.actorDirection = actor ? direction : undefined;
    if (actor) {
      const facing = playerFacing(actor, active);
      direction.x = Math.cos(facing);
      direction.y = Math.sin(facing);
    }
    const previousCamera = newScript || pausedPosition !== undefined ? undefined : current.camera;
    current.camera = advanceCameraFrame(previousCamera, mode, ball, position, delta, active, context);
    if (mode === "broadcast" && (action?.kind === "half_time" || action?.kind === "full_time")) {
      const targetZ = -17;
      const scale = 2.3;
      camera.position.set(0, BROADCAST_POSITION[1] * scale, targetZ + BROADCAST_POSITION[2] * scale);
      camera.lookAt(0, 0, targetZ);
      return;
    }
    if (mode === "broadcast" && position <= 1_200) {
      camera.position.set(0, 61, 98);
      camera.lookAt(0, 0, -5);
      return;
    }
    camera.position.set(...current.camera.pose.position);
    camera.lookAt(...current.camera.pose.target);
  }, -2);

  return (
    <>
      <CharacterBatch actors={actors} adaptive readPlacements={() => placements.current} />
      <mesh ref={ballRef}>
        <sphereGeometry args={[BALL_RADIUS, 12, 8]} />
        <meshLambertMaterial color={ballColor} />
      </mesh>
      {/* Top sahibinin ayağının altında takım renginde ince halka. */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={1}>
        <ringGeometry args={[0.55, 0.75, 40]} />
        <meshBasicMaterial transparent opacity={0.9} depthWrite={false} />
      </mesh>
      {labelMode !== "off" && script.players.map((player, index) => (
        <group key={player.id} ref={(group) => { labelGroups.current[index] = group; }}>
          {/* Ekrana dik (DOM) etiket: her açıdan okunur, boyutu sabit. */}
          <Html center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
            <div ref={(tag) => { labelTags.current[index] = tag; }} data-player-label={player.id} style={{ display: "none" }}
              className="whitespace-nowrap rounded bg-brand-charcoal/85 px-1.5 py-0.5 font-display text-[11px] font-bold leading-none text-brand-silver shadow">
              {labelText(player)}
            </div>
          </Html>
        </group>
      ))}
    </>
  );
});

export default memo(function MatchScene3D({ preference, fpsOutput, ...props }: Props) {
  const lowQuality = preference === "auto" ? undefined : preference === "low";
  const perimeter = useMemo(() => ({ clubs: [props.script.home, props.script.away] as const }),
    [props.script.home, props.script.away]);
  return (
    <PitchScene lowQuality={lowQuality} ultra={preference === "ultra"} perimeter={perimeter} animate={props.pausedPosition === undefined} className="h-full w-full">
      {(colors, mobile) => (
        <>
          <FrameQuality preference={preference} fpsOutput={fpsOutput} playing={props.pausedPosition === undefined} mobile={mobile} />
          <PlayersAndBall {...props} ballColor={colors.silver} />
        </>
      )}
    </PitchScene>
  );
});
