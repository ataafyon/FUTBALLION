"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { colorDifference, kitColors, MIN_KIT_DIFFERENCE, PITCH_COLOR, type MatchKitColors } from "@futballion/kits";
import { assistantRefereesAt, positionsAt, refereeAt } from "@futballion/match-motion";
import { actionAt, type MatchScript } from "@futballion/match-script";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, OrthographicCamera, SRGBColorSpace, Vector3 } from "three";
import { advanceCameraFrame, type CameraContext, type CameraFrame } from "../match-3d/camera/camera-path";
import { createMatchCameraSystem } from "../match-3d/camera/MatchCameraSystem";
import { cameraCues, type CameraFrame as ReplayFrame } from "../match-3d/camera/replay-timeline";
import type { CameraPreference } from "../match-3d/camera/camera-preference";
import { TUNNEL_TARGET } from "../match-3d/stadium/perimeter/layout";
import { CharacterBatch, type CharacterActor, type CharacterPlacement } from "../match-3d/character/CharacterBatch";
import { applyCharacterAnimation, neutralAnimation } from "../match-3d/character/animation-controller";
import { characterConfigFor, DEFAULT_KIT } from "../match-3d/character/config";
import { colorsFor, createCharacter } from "../match-3d/character/factory";
import { stadiumQuality, type RenderQuality, type QualityPreference } from "../match-3d/quality/quality";
import { stadiumConfigFor, type StadiumConfig } from "../match-3d/stadium/config";
import { StadiumSettings, useStadiumSettings } from "../match-3d/stadium/StadiumSettings";
import { CENTER, MIDFIELD, pitchOrigin } from "../match-3d/scene/geometry";
import { benchActor, benchCharacters } from "../match-3d/scene/bench-characters";
import { frameStadium } from "../match-3d/scene/stadium-framing";
import { PitchScene } from "../match-3d/scene/PitchScene";
import { showNetImpact } from "../match-3d/stadium/goal/GoalNet";
import type { CrowdDensity } from "../match-3d/stadium/stands/layout";
import { crowdCues, crowdReactionAt } from "../match-3d/stadium/stands/reaction";
import { createFrameQuality, sampleFrame } from "./lib/frame-quality";
import { DEFAULT_LABEL_MODE, LABEL_HEIGHT, LABEL_WIDTH, LABEL_ROW, labelText, nearestHolder, placeLabel, selectLabels, type LabelMode } from "./lib/labels";
import { BALL_RADIUS, ballRelease, ballShadowAt, officialAnimation, playerAnimationFrame, playerFacing, playerLift, prepareGoalStaging, stagedBallAt, stagedBallSpin, stagedGoalAt } from "./lib/staging";

type PlaybackProps = {
  script: MatchScript;
  readPosition: () => number;
  readCameraFrame?: () => ReplayFrame;
  pausedPosition?: number;
  cameraPreference: CameraPreference;
  labelMode?: LabelMode;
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

const officialIds = ["referee", "assistant-referee", "far-assistant-referee"] as const;

export function refereeShirt(kits: MatchKitColors): string {
  const others = [PITCH_COLOR, ...Object.values(kits).map(({ color }) => color)];
  // Altı yedek rengin aralarındaki fark 60'tan büyük. Her karşılaştırma en çok birini eler.
  const candidates = ["#0e0f14", "#c9d1d9", "#a6ff4d", "#d4af37",
    "#00ffff", "#ff00ff", "#ffff00", "#0000ff", "#ff0000", "#000000"];
  return candidates.find((color) => others.every((other) => colorDifference(color, other) >= MIN_KIT_DIFFERENCE))!;
}

function createOfficials(shirt: string, lowQuality: boolean) {
  const charcoal = "#0e0f14";
  const cardGeometry = new BoxGeometry(0.16, 0.23, 0.012);
  const flagGeometry = new BoxGeometry(0.25, 0.32, 0.018);
  const cardMaterial = new MeshBasicMaterial({ color: "#ffff00" });
  const flagMaterial = new MeshBasicMaterial({ color: "#d4af37" });
  const figures = officialIds.map((id, index) => {
    const config = characterConfigFor({ id, role: index === 0 ? "referee" : "assistantReferee" });
    const figure = createCharacter(config, lowQuality ? 2 : 1,
      { ...colorsFor(config, { charcoal, silver: "#c9d1d9" }), shirt });
    const prop = index === 0 ? new Mesh(cardGeometry, cardMaterial) : new Mesh(flagGeometry, flagMaterial);
    prop.position.set(index === 0 ? 0 : -0.13, index === 0 ? -0.1 : -0.13, 0.06);
    figure.bones.hand_r.add(prop);
    figure.mesh.visible = false;
    prop.visible = index !== 0;
    return { ...figure, body: config.body, prop };
  });
  return {
    figures,
    dispose() {
      figures.forEach(({ mesh }) => mesh.skeleton.dispose());
      cardGeometry.dispose();
      flagGeometry.dispose();
      cardMaterial.dispose();
      flagMaterial.dispose();
    },
  };
}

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

const PlayersAndBall = memo(function PlayersAndBall({ script, readPosition, readCameraFrame, pausedPosition, cameraPreference, labelMode = DEFAULT_LABEL_MODE, panelColor, quality, labelTags }: PlaybackProps & {
  labelTags: RefObject<(HTMLDivElement | null)[]>;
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
  const officialGroup = useRef<Group>(null);
  const officials = useRef<ReturnType<typeof createOfficials> | null>(null);
  const lowQuality = quality === "low";
  useLayoutEffect(() => {
    const group = officialGroup.current!;
    const squad = createOfficials(refereeShirt(kits), lowQuality);
    group.add(...squad.figures.map(({ mesh }) => mesh));
    officials.current = squad;
    invalidate();
    return () => {
      group.clear();
      squad.dispose();
      officials.current = null;
    };
  }, [kits, lowQuality, invalidate]);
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
  }), ...benchCharacters.map((seat) => {
    const side = seat.side === 0 ? "home" : "away";
    return benchActor(seat, kits[side].color, script[side].secondaryColor);
  })], [script, kits]);
  const placements = useRef<CharacterPlacement[]>([]);
  // Top sahibi halkası ve oyuncu etiketleri (GÖR-24). React'e her karede yazılmaz; doğrudan güncellenir.
  const shownLabels = useRef<string[]>([]);
  const labelPoint = useMemo(() => new Vector3(), []);
  const ringRef = useRef<Mesh>(null);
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
    labelMode?: LabelMode;
  }>({ position: NaN, direction: { x: 0, y: 0 }, context: {} });

  useLayoutEffect(() => {
    invalidate();
  }, [invalidate, script, pausedPosition, cameraPreference, labelMode]);

  useFrame(({ camera, size, gl, invalidate }, delta) => {
    const playback = pausedPosition === undefined ? readCameraFrame?.() : undefined;
    const replayGoal = playback?.replayGoal;
    const position = pausedPosition ?? playback?.sceneTimeMs ?? readPosition();
    const cameraMode = replayGoal ? "cinematic" : mode;
    const current = frame.current;
    const newScript = current.script !== script;
    const changed = newScript || position !== current.position || current.labelMode !== labelMode || officials.current?.figures[0]?.mesh.visible === false;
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
      const previousTime = Math.max(0, time - 100);
      const previousMotion = positionsAt(script, previousTime);
      const referee = refereeAt(script, time, motion);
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
        const facing = referee.card && action?.actor === player.id
          ? Math.atan2(referee.y - location.y, referee.x - location.x) : playerFacing(location);
        placement.yaw = Math.PI / 2 - facing;
        placement.animation = () => playerAnimationFrame(action, time, location, player.id,
          action?.side === player.side && action.actor !== player.id, previousMotion.players[player.id]);
        placement.animationTime = time;
        placement.timeline = script;
      }
      const assistants = assistantRefereesAt(script, time, motion);
      const previousAssistants = assistantRefereesAt(script, previousTime, previousMotion);
      officials.current?.figures.forEach(({ mesh, bones, body, prop }, index) => {
        const assistant = index > 0 ? assistants[index - 1] : undefined;
        const point = assistant ?? referee;
        const yaw = assistant ? (index === 1 ? Math.PI / 2 : -Math.PI / 2) : Math.PI / 2 - referee.facing;
        const dx = assistant ? assistant.x - previousAssistants[index - 1]!.x : 0;
        const moving = assistant ? Math.abs(dx) > 0.05 : referee.speed > 0.5;
        const clip = moving ? (assistant && dx * Math.sin(yaw) < 0 ? "backward_run" : "jog") : "idle";
        let animation = neutralAnimation(clip, (time / 650) % 1);
        const signalingAssistant = action?.kind === "offside" && index === (motion.ball.x < MIDFIELD ? 1 : 2);
        const signal = index === 0 || signalingAssistant ? officialAnimation(action, time) : undefined;
        if (signal?.weight) {
          animation.layers[0]!.weight = 1 - signal.weight;
          animation.layers.push(signal);
        }
        if (index === 0) {
          if (referee.clip && action) {
            animation = neutralAnimation(referee.clip, (time - action.t) / action.duration);
          }
          prop.visible = !!referee.card;
          if (referee.card) prop.material.color.set(referee.card === "yellow" ? "#ffff00" : "#ff0000");
        }
        mesh.visible = true;
        mesh.position.set(point.x, 0, point.y);
        mesh.rotation.y = yaw;
        applyCharacterAnimation(bones, body, animation);
      });
      benchCharacters.forEach(({ placement }, index) => {
        placements.current[script.players.length + index] = {
          ...placement, animation: () => neutralAnimation("idle", (time / 3000 + index / 8) % 1),
          animationTime: time, timeline: script,
        };
      });
      placements.current.length = actors.length;

      // Kimin etiketi görünecek: aktör ve top sahibi; önemli anlarda şutçu ve kaleci.
      const holder = nearestHolder(ball, motion.players);
      const activeAction = action && time < action.t + action.duration ? action : undefined;
      shownLabels.current = selectLabels(script, activeAction, holder, labelMode);
      const ring = ringRef.current;
      const highlighted = holder ?? activeAction?.actor;
      const holderLocation = highlighted ? motion.players[highlighted] : undefined;
      if (ring) {
        ring.visible = Boolean(holderLocation);
        if (holderLocation) {
          ring.position.set(holderLocation.x, 0.03, holderLocation.y);
          const side = script.players.find(({ id }) => id === highlighted)?.side;
          (ring.material as MeshBasicMaterial).color.set(side ? kits[side].color : panelColor);
        }
      }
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
    context.goalEnd = autoGoal && action ? cues.get(action) ?? goalEnd : goalEnd;
    context.replayGoal = replayGoal;
    context.tunnel = mode === "cinematic" && active?.restart === "half_time_exit" && position < active.t + 750
      ? [TUNNEL_TARGET[0] - MIDFIELD, TUNNEL_TARGET[1], TUNNEL_TARGET[2] - CENTER] : undefined;
    const pausedSeek = pausedPosition !== undefined && current.posePosition !== position;
    const reducedMotionCut = current.preference !== cameraPreference
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const previousCamera = newScript ? undefined : current.camera;
    current.camera = advanceCameraFrame(pausedSeek || reducedMotionCut ? undefined : previousCamera,
      cameraMode, ball, position, delta, active, context);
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
    if (labelMode !== "off") {
      const boxes: { x: number; y: number }[] = [];
      script.players.forEach((player, index) => {
        const tag = labelTags.current[index];
        if (!tag) return;
        const placement = placements.current[index];
        if (!placement || !shownLabels.current.includes(player.id)) {
          tag.style.visibility = "hidden";
          return;
        }
        labelPoint.set(placement.x + pitchOrigin[0], placement.y + LABEL_HEIGHT, placement.z + pitchOrigin[2]).project(nextCamera);
        if (labelPoint.z < -1 || labelPoint.z > 1 || Math.abs(labelPoint.x) > 1 || Math.abs(labelPoint.y) > 1) {
          tag.style.visibility = "hidden";
          return;
        }
        const box = placeLabel({ x: (labelPoint.x + 1) * size.width / 2, y: (1 - labelPoint.y) * size.height / 2 }, size, boxes);
        boxes.push(box);
        tag.style.transform = "translate(" + box.x + "px, " + box.y + "px)";
        tag.style.visibility = "visible";
      });
    }
    if (camera !== nextCamera) set({ camera: nextCamera });
    gl.domElement.dataset.cameraCut = current.camera.cut ?? "";
    gl.domElement.dataset.stadiumDrawCalls = String(gl.info.render.calls);
    gl.domElement.dataset.goalReplay = replayGoal ? "true" : "false";
    current.posePosition = position;
    current.preference = cameraPreference;
    const velocity = current.camera.pose.velocity;
    const moving = !!velocity && (Math.hypot(...velocity.position) > 0.02 || Math.hypot(...velocity.target) > 0.02);
    gl.domElement.dataset.cameraMoving = String(moving);
    if (pausedPosition !== undefined && (moving || changed || previousCamera?.mode !== mode)) invalidate();
  }, -0.5);

  return (
    <>
      <CharacterBatch actors={actors} adaptive readPlacements={() => placements.current} />
      <group ref={officialGroup} />
      <mesh ref={ballRef} castShadow={stadiumQuality[quality].shadows}>
        <sphereGeometry args={quality === "low" ? [BALL_RADIUS, 12, 8] : [BALL_RADIUS, 24, 16]} />
        <meshLambertMaterial map={textures.map} />
      </mesh>
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.95, 0.95]} />
        <meshBasicMaterial ref={shadowMaterial} map={textures.spot} transparent depthWrite={false} />
      </mesh>
      {/* Top sahibinin ayağının altında takım renginde ince halka. */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={1}>
        <ringGeometry args={[0.55, 0.75, lowQuality ? 16 : 32]} />
        <meshBasicMaterial transparent opacity={0.9} depthWrite={false} />
      </mesh>
    </>
  );
});

const densityLabels = {
  empty: "Boş", sparse: "Az", medium: "Orta", high: "Yüksek", full: "Tam dolu",
} satisfies Record<CrowdDensity, string>;

export default memo(function MatchScene3D({ preference, fpsOutput, kickoffAt, score, time, stadium, showRenderStats, labelMode = DEFAULT_LABEL_MODE, ...props }: Props) {
  const labelTags = useRef<(HTMLDivElement | null)[]>([]);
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
              <PlayersAndBall {...props} labelMode={labelMode} labelTags={labelTags} panelColor={colors.charcoal} quality={quality} />
            </>
          )}
        </PitchScene>
      </StadiumSettings.Provider>
      {labelMode !== "off" && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {props.script.players.map((player, index) => (
            <div key={player.id} ref={(tag) => { labelTags.current[index] = tag; }} data-player-label={player.id}
              style={{ visibility: "hidden", width: LABEL_WIDTH, height: LABEL_ROW - 2 }}
              className="absolute left-0 top-0 truncate rounded bg-brand-charcoal/85 px-1 text-center font-display text-[11px] font-bold leading-4 text-brand-silver">
              {labelText(player)}
            </div>
          ))}
        </div>
      )}
      {!stadium && <select aria-label="Seyirci yoğunluğu" value={density}
        className="absolute bottom-2 right-2 z-20 min-h-11 rounded bg-brand-charcoal/90 px-2 font-display text-sm text-brand-silver"
        onChange={(event) => setDensity(event.currentTarget.value as CrowdDensity)}>
        {Object.entries(densityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>}
    </div>
  );
});
