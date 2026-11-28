"use client";

import { useCallback, useRef, useState } from "react";
import type { PitchPoint, ScriptAction } from "@futballion/match-script";
import { getCameraPose, smoothCameraPose } from "./camera-path";
import type { CameraContext, CameraMode, CameraPose } from "./camera-path";

/** updateCamera, sahnenin kare döngüsünde saniye cinsinden adımla çağrılır. */
export function useBroadcastCamera(ballPosition: PitchPoint, action?: ScriptAction, context?: CameraContext) {
  const [mode, setMode] = useState<CameraMode>("broadcast");
  const previous = useRef<{ pose: CameraPose; replayId?: string } | null>(null);

  const updateCamera = useCallback((deltaSeconds: number): CameraPose => {
    const target = getCameraPose(mode, ballPosition, action, context);
    const replayId = context?.replayGoal?.id;
    const current = previous.current;
    // Tekrar geçişi bir yayın kesmesidir. Canlı takip ve mod geçişleri yumuşaktır.
    const pose = current && current.replayId === replayId
      ? smoothCameraPose(current.pose, target, deltaSeconds)
      : target;
    previous.current = { pose, replayId };
    return pose;
  }, [mode, ballPosition, action, context]);

  return { mode, setMode, updateCamera };
}
