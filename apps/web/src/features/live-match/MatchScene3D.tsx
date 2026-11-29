"use client";

import { useFrame } from "@react-three/fiber";
import { kitColors } from "@futballion/kits";
import { positionsAt } from "@futballion/match-motion";
import { memo, useMemo, useRef } from "react";
import { getCameraPose, smoothCameraPose, type CameraMode, type CameraPose } from "../match-3d/camera/camera-path";
import { MechPlayer } from "../match-3d/figure/MechPlayer";
import { PitchScene } from "../match-3d/scene/PitchScene";
import { toScenePosition } from "../match-3d/scene/geometry";
import { BALL_RADIUS, ballRelease, playerAnimation, playerFacing, playerPose, stagedBallAt } from "./lib/staging";
import type { MatchSceneProps } from "./MatchPitch";

type Props = MatchSceneProps & { mode: CameraMode; lowQuality?: boolean };

function PlayersAndBall({ script, position, action, mode, lowQuality, ballColor }: Props & { ballColor: string }) {
  const kits = useMemo(() => kitColors(script.home, script.away), [script.home, script.away]);
  const release = useMemo(() => ballRelease(script, action), [script, action]);
  const motion = useMemo(() => positionsAt(script, position), [script, position]);
  const ball = stagedBallAt(script, action, position, motion.ball, release);
  const actor = action?.actor ? motion.players[action.actor] : undefined;
  const active = action && position < action.t + action.duration ? action : undefined;
  const facing = actor ? playerFacing(actor, active) : 0;
  const previous = useRef<CameraPose>(null);

  useFrame(({ camera }, delta) => {
    const target = getCameraPose(mode, ball, active, {
      actorPosition: actor,
      actorDirection: actor ? { x: Math.cos(facing), y: Math.sin(facing) } : undefined,
    });
    const pose = previous.current ? smoothCameraPose(previous.current, target, delta) : target;
    previous.current = pose;
    camera.position.set(...pose.position);
    camera.lookAt(...pose.target);
  });

  return (
    <>
      {script.players.map((player) => {
        const location = motion.players[player.id];
        if (!location) return null;
        const animation = playerAnimation(action, position, player.id);
        const goalkeeper = player.role === "GK";
        const kit = !goalkeeper ? kits[player.side]
          : player.side === "home" ? kits.homeGoalkeeper : kits.awayGoalkeeper;
        return (
          <group key={player.id} position={toScenePosition(location)}
            rotation-y={Math.PI / 2 - playerFacing(location, animation)}>
            <MechPlayer color={kit.color} secondary={script[player.side].secondaryColor}
              number={player.number} role={goalkeeper ? "goalkeeper" : "player"}
              goalkeeperColor={goalkeeper ? kit.color : undefined}
              pose={playerPose(animation, position, location.speed)} />
          </group>
        );
      })}
      <mesh position={toScenePosition(ball, ball.z + BALL_RADIUS)}>
        <sphereGeometry args={[BALL_RADIUS, lowQuality ? 8 : 12, lowQuality ? 6 : 8]} />
        <meshLambertMaterial color={ballColor} />
      </mesh>
    </>
  );
}

export default memo(function MatchScene3D(props: Props) {
  return (
    <PitchScene lowQuality={props.lowQuality} className="h-full w-full">
      {(colors) => <PlayersAndBall {...props} ballColor={colors.silver} />}
    </PitchScene>
  );
});
