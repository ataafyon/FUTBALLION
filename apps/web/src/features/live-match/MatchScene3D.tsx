"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { kitColors } from "@futballion/kits";
import { positionsAt } from "@futballion/match-motion";
import { actionAt, type MatchScript } from "@futballion/match-script";
import { memo, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Mesh } from "three";
import { advanceCameraFrame, type CameraContext, type CameraFrame, type CameraMode } from "../match-3d/camera/camera-path";
import type { FigureActor, FigurePlacement } from "../match-3d/figure/batches";
import { CharacterBatch } from "../match-3d/character/CharacterBatch";
import type { QualityPreference } from "../match-3d/quality/quality";
import { MIDFIELD, PITCH_WIDTH } from "../match-3d/scene/geometry";
import { PitchScene } from "../match-3d/scene/PitchScene";
import { createFrameQuality, sampleFrame } from "./lib/frame-quality";
import { BALL_RADIUS, ballRelease, playerAnimation, playerFacing, playerLift, playerPose, stagedBallAt } from "./lib/staging";

type Props = {
  script: MatchScript;
  readPosition: () => number;
  pausedPosition?: number;
  mode: CameraMode;
  preference: QualityPreference;
  fpsOutput: RefObject<HTMLOutputElement | null>;
};

function FrameQuality({ preference, fpsOutput, playing }: Pick<Props, "preference" | "fpsOutput"> & { playing: boolean }) {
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
    if (preference === "high") setShadows(true);
    if (preference === "low") {
      setShadows(false);
      if (get().viewport.dpr !== 1) get().setDpr(1);
    }
    const { enabled } = gl.shadowMap;
    const preferredDpr = get().viewport.dpr;
    let reducedDpr = false;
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
      if (preference === "auto") {
        if (measurement.stage >= 1) setShadows(false);
        if (measurement.stage === 2 && get().viewport.dpr > 1) {
          reducedDpr = true;
          get().setDpr(1);
        }
      }
      if (!sampled) return;
      if (fpsOutput.current) fpsOutput.current.textContent = Math.round(measurement.fps) + " FPS";
    }

    sampler.current = update;
    return () => {
      sampler.current = null;
      document.removeEventListener("visibilitychange", reset);
      if (preference === "auto") setShadows(enabled);
      if (reducedDpr && get().viewport.dpr === 1) get().setDpr(preferredDpr);
    };
  }, [get, preference, fpsOutput]);

  useFrame((_, delta) => {
    if (playing) sampler.current?.(delta);
  });
  return null;
}

const assistantReferee = { x: MIDFIELD, y: 0, z: PITCH_WIDTH + 0.7, yaw: Math.PI };

const PlayersAndBall = memo(function PlayersAndBall({ script, readPosition, pausedPosition, mode, ballColor }: Omit<Props, "preference" | "fpsOutput"> & { ballColor: string }) {
  const invalidate = useThree((state) => state.invalidate);
  const ballRef = useRef<Mesh>(null);
  const kits = useMemo(() => kitColors(script.home, script.away), [script.home, script.away]);
  const actors = useMemo<FigureActor[]>(() => [...script.players.map((player) => {
    const goalkeeper = player.role === "GK";
    const kit = !goalkeeper ? kits[player.side]
      : player.side === "home" ? kits.homeGoalkeeper : kits.awayGoalkeeper;
    return {
      id: player.id, name: player.name, number: player.number,
      role: goalkeeper ? "goalkeeper" as const : "player" as const,
      color: kit.color, secondary: script[player.side].secondaryColor,
    };
  }), { id: "assistant-referee", role: "referee", color: "", secondary: "" }], [script, kits]);
  const placements = useRef<FigurePlacement[]>([]);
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
  }>({ position: NaN, direction: { x: 0, y: 0 }, context: {} });

  useLayoutEffect(() => {
    invalidate();
  }, [invalidate, script, pausedPosition, mode]);

  useFrame(({ camera }, delta) => {
    const position = pausedPosition ?? readPosition();
    const current = frame.current;
    const newScript = current.script !== script;
    const changed = newScript || position !== current.position;
    if (changed) {
      current.script = script;
      current.position = position;
      const action = actionAt(script, position);
      if (newScript || action !== current.action) {
        current.action = action;
        current.release = ballRelease(script, action, true);
      }
      const time = Math.max(0, position);
      const motion = positionsAt(script, time);
      const ball = stagedBallAt(script, action, time, motion.ball, current.release);
      current.ball = ball;
      current.actor = action?.actor ? motion.players[action.actor] : undefined;
      ballRef.current?.position.set(ball.x, ball.z + BALL_RADIUS, ball.y);

      for (let i = 0; i < script.players.length; i++) {
        const player = script.players[i];
        const location = motion.players[player.id];
        if (!location) continue;
        const animation = playerAnimation(action, time, player.id);
        const placement = placements.current[i] ??= { x: 0, y: 0, z: 0, yaw: 0 };
        placement.x = location.x;
        placement.y = playerLift(animation, time);
        placement.z = location.y;
        placement.yaw = Math.PI / 2 - playerFacing(location, animation);
        placement.pose = playerPose(animation, time, location, action);
      }
      placements.current[script.players.length] = assistantReferee;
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
    camera.position.set(...current.camera.pose.position);
    camera.lookAt(...current.camera.pose.target);
  }, -2);

  return (
    <>
      <CharacterBatch actors={actors} readPlacements={() => placements.current} />
      <mesh ref={ballRef}>
        <sphereGeometry args={[BALL_RADIUS, 12, 8]} />
        <meshLambertMaterial color={ballColor} />
      </mesh>
    </>
  );
});

export default memo(function MatchScene3D({ preference, fpsOutput, ...props }: Props) {
  const lowQuality = preference === "auto" ? undefined : preference === "low";
  return (
    <PitchScene lowQuality={lowQuality} animate={props.pausedPosition === undefined} className="h-full w-full">
      {(colors) => (
        <>
          <FrameQuality preference={preference} fpsOutput={fpsOutput} playing={props.pausedPosition === undefined} />
          <PlayersAndBall {...props} ballColor={colors.silver} />
        </>
      )}
    </PitchScene>
  );
});
