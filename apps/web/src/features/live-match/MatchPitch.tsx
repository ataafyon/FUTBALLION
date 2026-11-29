"use client";

import { positionsAt } from "@futballion/match-motion";
import { actionAt, type MatchScript, type ScriptAction } from "@futballion/match-script";
import { memo, useEffect, useRef } from "react";
import { PITCH_LENGTH, PITCH_WIDTH } from "../match-3d/scene/geometry";
import { actionProgress } from "./lib/clock";
import { ballRelease, stagedBallAt } from "./lib/staging";

function move(marker: HTMLSpanElement, x: number, y: number) {
  marker.style.left = x / PITCH_LENGTH * 100 + "%";
  marker.style.top = y / PITCH_WIDTH * 100 + "%";
}

export const MatchPitch = memo(function MatchPitch({ script, readPosition }: {
  script: MatchScript;
  readPosition: () => number;
}) {
  const pitchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const pitch = pitchRef.current;
    if (!pitch) return;
    const players = pitch.querySelectorAll<HTMLSpanElement>("[data-player]");
    const ballMarker = pitch.querySelector<HTMLSpanElement>("[data-ball]");
    let frame: number;
    let previous = NaN;
    let stagedAction: ScriptAction | undefined;
    let release: ReturnType<typeof ballRelease>;
    function draw() {
      const position = readPosition();
      if (position !== previous) {
        previous = position;
        const action = actionAt(script, position);
        const actor = action && position < action.t + action.duration ? action.actor : undefined;
        const motion = positionsAt(script, position);
        for (let i = 0; i < script.players.length; i++) {
          const player = script.players[i];
          const marker = players[i];
          const point = motion.players[player.id];
          const active = actor === player.id;
          move(marker, point.x, point.y);
          marker.style.scale = active && action ? String(1 + actionProgress(action, position) * 0.45) : "";
          marker.classList.toggle("z-10", active);
          marker.classList.toggle("ring-2", active);
          marker.classList.toggle("ring-brand-lime", active);
        }
        if (ballMarker) {
          if (stagedAction !== action) {
            stagedAction = action;
            release = ballRelease(script, action);
          }
          const ball = stagedBallAt(script, action, position, motion.ball, release);
          move(ballMarker, ball.x, ball.y);
        }
      }
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frame);
  }, [script, readPosition]);

  return (
    <div ref={pitchRef} className="relative aspect-[105/68] h-full max-w-full overflow-hidden rounded-md border border-brand-silver/50 bg-brand-deep" aria-hidden="true">
      <div className="absolute inset-y-0 left-1/2 border-l border-brand-silver/50" />
      <div className="absolute left-1/2 top-1/2 aspect-square w-[17%] -translate-1/2 rounded-full border border-brand-silver/50" />
      <div className="absolute left-0 top-[20%] h-[60%] w-[16%] border-y border-r border-brand-silver/50" />
      <div className="absolute right-0 top-[20%] h-[60%] w-[16%] border-y border-l border-brand-silver/50" />
      {script.players.map((player) => (
        <span data-player key={player.id}
          className={`absolute grid aspect-square w-[4%] -translate-1/2 place-items-center rounded-sm border border-brand-charcoal text-[clamp(5px,1.5vw,12px)] font-bold leading-none text-brand-charcoal ${player.side === "home" ? "bg-brand-lime" : "bg-brand-silver"}`}>
          {player.number}
        </span>
      ))}
      <span data-ball className="absolute z-20 aspect-square w-[2%] -translate-1/2 rounded-full border border-brand-charcoal bg-brand-silver" />
    </div>
  );
});
