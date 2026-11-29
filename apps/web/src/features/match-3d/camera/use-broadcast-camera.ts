"use client";

import { useCallback, useRef, useState } from "react";
import type { PitchPoint, ScriptAction } from "@futballion/match-script";
import { getCameraPose, smoothCameraPose } from "./camera-path";
import type { CameraContext, CameraMode, CameraPose } from "./camera-path";

/** updateCamera, sahnenin kare döngüsünde saniye cinsinden adımla çağrılır. */
export function useBroadcastCamera(ballPosition: PitchPoint, action?: ScriptAction, context?: CameraContext) {
  const [mode, setMode] = useState<CameraMode>("broadcast");
  const previous = useRef<CameraPose>(null);

  const updateCamera = useCallback((deltaSeconds: number): CameraPose => {
    const target = getCameraPose(mode, ballPosition, action, context);
    const pose = previous.current ? smoothCameraPose(previous.current, target, deltaSeconds) : target;
    previous.current = pose;
    return pose;
  }, [mode, ballPosition, action, context]);

  return { mode, setMode, updateCamera };
}
