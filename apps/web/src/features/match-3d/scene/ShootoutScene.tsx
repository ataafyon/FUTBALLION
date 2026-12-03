"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import type { ScriptAction } from "@futballion/match-script";
import { actionProgress } from "../../live-match/lib/clock";

const Shootout3D = dynamic(() => import("./Shootout3D"), { ssr: false });

function subscribeToFrames(update: () => void) {
  let frame = requestAnimationFrame(function tick() {
    update();
    frame = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(frame);
}

export function ShootoutScene({ action, readPosition, perspective }: {
  action: ScriptAction; readPosition: () => number; perspective: boolean;
}) {
  const outcome = action.shootout;
  const progress = useSyncExternalStore(subscribeToFrames, () => actionProgress(action, readPosition()), () => 0);
  const run = outcome ? 1 : Math.min(1, progress * 2);
  const flight = outcome ? Math.min(1, progress * 2) : Math.max(0, progress * 2 - 1);
  const ballX = outcome ? 50 + (outcome.scored ? 11 : 25) * flight : 50;
  const ballY = outcome ? 34 - 12 * flight : 72 - 38 * flight;
  const dive = outcome ? Math.min(1, progress * 5) : 0;
  return (
    <div role="img" aria-label="Penaltı sahnesi" className="relative h-full w-full overflow-hidden bg-brand-deep">
      <div className="absolute inset-0">
        <div className="absolute inset-x-[20%] top-[28%] h-[60%] border-2 border-brand-silver/60" />
        <div className="absolute inset-x-[33%] top-[11%] h-[19%] rounded-t border-4 border-brand-silver bg-brand-charcoal" />
        <div aria-hidden="true" className="absolute h-[15%] w-[5%] rounded-full bg-brand-lime"
          style={{ left: (50 - 10 * dive) + "%", top: "20%", transform: "translateX(-50%) rotate(" + -65 * dive + "deg)" }} />
        <div aria-hidden="true" className="absolute left-1/2 h-[15%] w-[5%] -translate-x-1/2 rounded-full bg-brand-silver"
          style={{ top: (86 - 9 * run) + "%" }} />
        <div aria-hidden="true" className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-charcoal bg-brand-silver"
          style={{ left: ballX + "%", top: ballY + "%" }} />
      </div>
      {perspective && (
        <div className="absolute inset-0" aria-hidden="true">
          <Shootout3D run={run} dive={dive} ballX={ballX} ballY={ballY} />
        </div>
      )}
      {outcome && progress >= 0.5 && (
        <strong className="absolute inset-x-0 bottom-2 text-center font-display text-brand-lime">
          {outcome.scored ? "Gol!" : "Kaçtı!"}
        </strong>
      )}
    </div>
  );
}
