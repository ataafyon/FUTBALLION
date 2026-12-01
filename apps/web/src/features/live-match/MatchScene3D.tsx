"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { kitColors } from "@futballion/kits";
import { positionsAt } from "@futballion/match-motion";
import { actionAt, type MatchScript } from "@futballion/match-script";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { CanvasTexture, Mesh, OrthographicCamera, SRGBColorSpace, Vector3, type MeshBasicMaterial } from "three";
import { advanceCameraFrame, type CameraContext, type CameraFrame } from "../match-3d/camera/camera-path";
import { createMatchCameraSystem } from "../match-3d/camera/MatchCameraSystem";
import { cameraCues, cinematicReplayAt } from "../match-3d/camera/replay-timeline";
import type { CameraPreference } from "../match-3d/camera/camera-preference";
import { TUNNEL_TARGET } from "../match-3d/stadium/perimeter/layout";
import { CharacterBatch, type CharacterActor, type CharacterPlacement } from "../match-3d/character/CharacterBatch";
import { neutralAnimation } from "../match-3d/character/animation-controller";
import { DEFAULT_KIT } from "../match-3d/character/config";
import { stadiumQuality, type RenderQuality, type QualityPreference } from "../match-3d/quality/quality";
import { stadiumConfigFor, type StadiumConfig } from "../match-3d/stadium/config";
import { StadiumSettings, useStadiumSettings } from "../match-3d/stadium/StadiumSettings";
import { CENTER, MIDFIELD, PITCH_WIDTH } from "../match-3d/scene/geometry";
import { benchActor, benchCharacters } from "../match-3d/scene/bench-characters";
import { frameStadium } from "../match-3d/scene/stadium-framing";
import { PitchScene } from "../match-3d/scene/PitchScene";
import { showNetImpact } from "../match-3d/stadium/goal/GoalNet";
import type { CrowdDensity } from "../match-3d/stadium/stands/layout";
import { crowdCues, crowdReactionAt } from "../match-3d/stadium/stands/reaction";
import { createFrameQuality, sampleFrame } from "./lib/frame-quality";
import { BALL_RADIUS, ballRelease, ballShadowAt, officialAnimation, playerAnimationFrame, playerFacing, playerLift, prepareGoalStaging, stagedBallAt, stagedBallSpin, stagedGoalAt } from "./lib/staging";

type PlaybackProps = {
  script: MatchScript;
  readPosition: () => number;
  pausedPosition?: number;
  cameraPreference: CameraPreference;
};

type Props = PlaybackProps & {
  kickoffAt?: number;
  score: string;
  time: string;
  preference: QualityPreference;
  fpsOutput: RefObject<HTMLOutputElement | null>;
  stadium?: StadiumConfig;
  showRenderStats?: boolean;
};

function FrameQuality({ preference, fpsOutput, playing, quality, showRenderStats }: Pick<Props, "preference" | "fpsOutput" | "showRenderStats"> & {
  playing: boolean; quality: RenderQuality;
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
    const profile = stadiumQuality[quality];
    setShadows(profile.shadows);
    const { enabled } = gl.shadowMap;
    const setResolution = (stage: number) => {
      const cap = stage === 2 ? 1 : stage === 1 ? 1.25 : profile.pixelRatio;
      const dpr = Math.max(1, Math.min(window.devicePixelRatio, cap));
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
      if (preference === "auto") setResolution(measurement.stage);
      const size = Math.min(profile.textureSize, gl.capabilities.maxTextureSize);
      const grassMiB = (2 * size ** 2 * 4 * (4 / 3) / 1024 ** 2).toFixed(1);
      const fps = measurement.fps.toFixed(1);
      const { calls, triangles } = gl.info.render;
      const { dataset } = gl.domElement;
      dataset.stadiumQuality = quality;
      dataset.stadiumFps = fps;
      dataset.stadiumCalls = String(calls);
      dataset.stadiumTriangles = String(triangles);
      dataset.stadiumTextureMib = grassMiB;
      if (fpsOutput.current) fpsOutput.current.textContent = showRenderStats
        ? `${fps} FPS · ${calls} çizim çağrısı · ${triangles} üçgen · ${grassMiB} MiB çim dokusu (tahmini) · ${gl.info.memory.textures} doku`
        : `${fps} FPS`;
    }

    sampler.current = update;
    return () => {
      sampler.current = null;
      document.removeEventListener("visibilitychange", reset);
      if (preference === "auto") setShadows(enabled);
    };
  }, [get, preference, fpsOutput, quality, showRenderStats]);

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

function ballTextures(panelColor: string) {
  const surface = document.createElement("canvas");
  surface.width = 256;
  surface.height = 128;
  const ctx = surface.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, surface.width, surface.height);
  ctx.fillStyle = panelColor;

  // On iki beşgenin merkezleri ikosahedronun köşelerine denk gelir.
  const golden = (1 + Math.sqrt(5)) / 2;
  const panels = [-1, 1].flatMap((a) => [-golden, golden].flatMap((b) =>
    [new Vector3(0, a, b), new Vector3(b, 0, a), new Vector3(a, b, 0)],
  )).map((normal) => {
    normal.normalize();
    const tangent = new Vector3(0, 1, 0).cross(normal).normalize();
    return { normal, tangent, bitangent: normal.clone().cross(tangent) };
  });
  const point = new Vector3();
  const sector = 2 * Math.PI / 5;
  for (let y = 0; y < surface.height; y++) {
    const polar = Math.PI * (y + 0.5) / surface.height;
    const ring = Math.sin(polar);
    for (let x = 0; x < surface.width; x++) {
      const azimuth = 2 * Math.PI * (x + 0.5) / surface.width;
      point.set(-ring * Math.cos(azimuth), Math.cos(polar), ring * Math.sin(azimuth));
      if (panels.some(({ normal, tangent, bitangent }) => {
        if (point.dot(normal) < 0.94) return false;
        const u = point.dot(tangent);
        const v = point.dot(bitangent);
        const angle = (Math.atan2(v, u) + 3 * Math.PI) % sector - sector / 2;
        return Math.hypot(u, v) * Math.cos(angle) < 0.27;
      })) ctx.fillRect(x, y, 1, 1);
    }
  }
  const map = new CanvasTexture(surface);
  map.colorSpace = SRGBColorSpace;

  const spot = document.createElement("canvas");
  spot.width = spot.height = 32;
  const shadow = spot.getContext("2d")!;
  const gradient = shadow.createRadialGradient(16, 16, 1, 16, 16, 16);
  gradient.addColorStop(0, "rgba(0, 0, 0, 1)");
  gradient.addColorStop(0.5, "rgba(0, 0, 0, 0.45)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  shadow.fillStyle = gradient;
  shadow.fillRect(0, 0, 32, 32);
  return { map, spot: new CanvasTexture(spot) };
}

const PlayersAndBall = memo(function PlayersAndBall({ script, readPosition, pausedPosition, cameraPreference, panelColor, quality }: PlaybackProps & {
  panelColor: string;
  quality: RenderQuality;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const ballRef = useRef<Mesh>(null);
  const shadowRef = useRef<Mesh>(null);
  const shadowMaterial = useRef<MeshBasicMaterial>(null);
  const spinAxis = useMemo(() => new Vector3(), []);
  const textures = useMemo(() => ballTextures(panelColor), [panelColor]);
  useEffect(() => () => {
    textures.map.dispose();
    textures.spot.dispose();
  }, [textures]);
  const scene = useThree((state) => state.scene);
  const { mode, behindPlayer, autoGoal, goalEnd } = cameraPreference;
  const get = useThree((state) => state.get);
  const set = useThree((state) => state.set);
  const stadiumRows = useStadiumSettings()?.structure.rows;
  const cameraSystem = useMemo(() => createMatchCameraSystem(), []);
  useLayoutEffect(() => {
    const original = get().camera;
    return () => {
      cameraSystem.restore();
      set({ camera: original });
    };
  }, [cameraSystem, get, set]);
  const cues = useMemo(() => cameraCues(script), [script]);
  const goals = useMemo(() => prepareGoalStaging(script), [script]);
  useLayoutEffect(() => () => showNetImpact(scene), [scene]);
  const kits = useMemo(() => kitColors(script.home, script.away), [script.home, script.away]);
  const actors = useMemo<CharacterActor[]>(() => [...script.players.map((player) => {
    const goalkeeper = player.role === "GK";
    const kit = !goalkeeper ? kits[player.side]
      : player.side === "home" ? kits.homeGoalkeeper : kits.awayGoalkeeper;
    const team = script[player.side];
    const striped = !goalkeeper && kit.color === DEFAULT_KIT.primary && team.secondaryColor === DEFAULT_KIT.secondary;
    return {
      id: player.id, name: player.name, number: player.number,
      role: goalkeeper ? "goalkeeper" as const : "player" as const,
      color: kit.color, secondary: team.secondaryColor,
      pattern: striped ? "vertical_stripes" as const : "solid" as const,
    };
  }), ...officials.map(({ id, characterRole }) => ({ id, characterRole, role: "referee" as const, color: "", secondary: "" })),
  ...benchCharacters.map((seat) => {
    const side = seat.side === 0 ? "home" : "away";
    return benchActor(seat, kits[side].color, script[side].secondaryColor);
  })], [script, kits]);
  const placements = useRef<CharacterPlacement[]>([]);
  const frame = useRef<{
    script?: MatchScript;
    position: number;
    posePosition?: number;
    preference?: CameraPreference;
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
  }, [invalidate, script, pausedPosition, cameraPreference]);

  useFrame(({ camera, size, gl, invalidate }, delta) => {
    const livePosition = pausedPosition ?? readPosition();
    const liveAction = actionAt(script, livePosition);
    const cue = liveAction && cues.get(liveAction);
    const replay = mode === "cinematic" ? cinematicReplayAt(liveAction, cue?.previousGoal, livePosition) : undefined;
    const position = replay?.sceneTimeMs ?? livePosition;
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
      const previousMotion = positionsAt(script, Math.max(0, time - 100));
      const goal = stagedGoalAt(goals, time);
      showNetImpact(scene, goal?.impact);
      const ball = goal?.ball ?? stagedBallAt(script, action, time, motion.ball, current.release);
      current.ball = ball;
      current.actor = action?.actor ? motion.players[action.actor] : undefined;
      const mesh = ballRef.current;
      if (mesh) {
        mesh.position.set(ball.x, ball.z + BALL_RADIUS, ball.y);
        const spin = action && stagedBallSpin(action, time, current.release, script);
        if (spin) spinAxis.set(spin.x, spin.y, spin.z);
        const angle = spin ? spinAxis.length() : 0;
        if (angle > 0) mesh.quaternion.setFromAxisAngle(spinAxis.multiplyScalar(1 / angle), angle);
        else mesh.quaternion.identity();
      }
      const shadow = ballShadowAt(ball.z);
      shadowRef.current?.position.set(ball.x, 0.018, ball.y);
      shadowRef.current?.scale.setScalar(shadow.scale);
      if (shadowMaterial.current) shadowMaterial.current.opacity = shadow.opacity;

      for (let i = 0; i < script.players.length; i++) {
        const player = script.players[i];
        const location = motion.players[player.id];
        if (!location) continue;
        const placement = placements.current[i] ??= { x: 0, y: 0, z: 0, yaw: 0 };
        placement.x = location.x;
        placement.y = playerLift(action, time, player.id);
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
    }
    if (!current.ball) return;
    const aspect = Math.max(1, size.width) / Math.max(1, size.height);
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
    context.behindPlayer = behindPlayer;
    context.goalEnd = autoGoal ? cue?.end ?? goalEnd : goalEnd;
    context.replayGoal = replay?.goal;
    context.tunnel = mode === "cinematic" && active?.restart === "half_time_exit" && position < active.t + 750
      ? [TUNNEL_TARGET[0] - MIDFIELD, TUNNEL_TARGET[1], TUNNEL_TARGET[2] - CENTER] : undefined;
    const pausedSeek = pausedPosition !== undefined && current.posePosition !== livePosition;
    const reducedMotionCut = current.preference !== cameraPreference
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const previousCamera = newScript ? undefined : current.camera;
    current.camera = advanceCameraFrame(pausedSeek || reducedMotionCut ? undefined : previousCamera,
      mode, ball, livePosition, delta, active, context);
    if (previousCamera && (pausedSeek || reducedMotionCut)) {
      current.camera.cut = pausedSeek ? "seek" : "preference";
    }
    const portrait = window.matchMedia("(orientation: portrait) and (max-width: 767px)").matches;
    const framing = frameStadium(current.camera, aspect, portrait, stadiumRows);
    const nextCamera = cameraSystem.update(scene, framing.frame, aspect, portrait, [ball.x - MIDFIELD, ball.z + BALL_RADIUS, ball.y - CENTER]);
    if (nextCamera instanceof OrthographicCamera && framing.bounds) {
      Object.assign(nextCamera, framing.bounds);
      nextCamera.up.set(0, 0, 1);
      nextCamera.lookAt(...framing.frame.pose.target);
      nextCamera.updateProjectionMatrix();
      nextCamera.updateMatrixWorld();
    }
    if (camera !== nextCamera) set({ camera: nextCamera });
    gl.domElement.dataset.cameraCut = current.camera.cut ?? "";
    gl.domElement.dataset.stadiumDrawCalls = String(gl.info.render.calls);
    gl.domElement.dataset.goalReplay = replay ? "true" : "false";
    current.posePosition = livePosition;
    current.preference = cameraPreference;
    const velocity = current.camera.pose.velocity;
    const moving = !!velocity && (Math.hypot(...velocity.position) > 0.02 || Math.hypot(...velocity.target) > 0.02);
    gl.domElement.dataset.cameraMoving = String(moving);
    if (pausedPosition !== undefined && (moving || changed || previousCamera?.mode !== mode)) invalidate();
  }, -0.5);

  return (
    <>
      <CharacterBatch actors={actors} adaptive readPlacements={() => placements.current} />
      <mesh ref={ballRef} castShadow={stadiumQuality[quality].shadows}>
        <sphereGeometry args={quality === "low" ? [BALL_RADIUS, 12, 8] : [BALL_RADIUS, 24, 16]} />
        <meshLambertMaterial map={textures.map} />
      </mesh>
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.95, 0.95]} />
        <meshBasicMaterial ref={shadowMaterial} map={textures.spot} transparent depthWrite={false} />
      </mesh>
    </>
  );
});

const densityLabels = {
  empty: "Boş", sparse: "Az", medium: "Orta", high: "Yüksek", full: "Tam dolu",
} satisfies Record<CrowdDensity, string>;

export default memo(function MatchScene3D({ preference, fpsOutput, kickoffAt, score, time, stadium, showRenderStats, ...props }: Props) {
  const [density, setDensity] = useState<CrowdDensity>("high");
  const { matchId, home, away } = props.script;
  const config = useMemo(() => stadium ?? stadiumConfigFor({ matchId, kickoffAt }, home), [stadium, matchId, kickoffAt, home]);
  const quality = preference === "auto" || preference === "2d" ? config.quality : preference;
  const settings = useMemo(() => ({ ...config, quality }), [config, quality]);
  const perimeter = useMemo(() => ({ clubs: [home, away] as const, ads: config.ads }), [home, away, config.ads]);
  const cues = useMemo(() => crowdCues(props.script), [props.script]);
  function readCrowdFrame() {
    const ms = props.pausedPosition ?? props.readPosition();
    return { seconds: ms / 1000, home: crowdReactionAt(cues, ms, "home"), away: crowdReactionAt(cues, ms, "away") };
  }
  return (
    <div className="relative h-full w-full">
      <StadiumSettings.Provider value={settings}>
        <PitchScene openRoof={props.cameraPreference.mode === "overhead"} lowQuality={quality === "low"} perimeter={perimeter} teamColors={config.seatColors} pattern={config.pattern}
          lighting={config.lighting} rainEnabled={stadiumQuality[quality].particles} matchId={matchId} scoreboard={{ score, time, clubs: perimeter.clubs }}
          crowdDensity={stadium ? config.crowdDensity : density} readCrowdFrame={readCrowdFrame} animate={props.pausedPosition === undefined} className="h-full w-full">
          {(colors) => (
            <>
              <FrameQuality preference={preference} fpsOutput={fpsOutput} playing={props.pausedPosition === undefined}
                quality={quality} showRenderStats={showRenderStats} />
              <PlayersAndBall {...props} panelColor={colors.charcoal} quality={quality} />
            </>
          )}
        </PitchScene>
      </StadiumSettings.Provider>
      {!stadium && <select aria-label="Seyirci yoğunluğu" value={density}
        className="absolute bottom-2 right-2 min-h-11 rounded bg-brand-charcoal/90 px-2 font-display text-sm text-brand-silver"
        onChange={(event) => setDensity(event.currentTarget.value as CrowdDensity)}>
        {Object.entries(densityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>}
    </div>
  );
});
