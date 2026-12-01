"use client";

import { refereeAt } from "@futballion/match-motion";
import type { MatchScript } from "@futballion/match-script";
import { memo, useEffect, useMemo, useRef } from "react";
import { actionProgress } from "./lib/clock";
import {
  BALL_SIZE, MARKER_SIZE, VIEW_LENGTH, VIEW_WIDTH, ballDisplay, ballHolder, createBallTracker, markerColors,
  pitchMarkings, pitchPercent, playerMarkerColors,
} from "./lib/pitch-2d";

function move(marker: HTMLElement, x: number, y: number) {
  const { left, top } = pitchPercent(x, y);
  marker.style.left = left + "%";
  marker.style.top = top + "%";
}

const line = { fill: "none", stroke: "var(--color-brand-silver)", strokeOpacity: 0.55, strokeWidth: 0.18 } as const;
// Hafif çim şeritleri: yalnızca marka renkleri (deep ve ona karışan green).
const grass = "repeating-linear-gradient(90deg, var(--color-brand-deep) 0 9.09%, color-mix(in srgb, var(--color-brand-deep) 82%, var(--color-brand-green)) 9.09% 18.18%)";

export const MatchPitch = memo(function MatchPitch({ script, readPosition }: {
  script: MatchScript;
  readPosition: () => number;
}) {
  const pitchRef = useRef<HTMLDivElement>(null);
  const markings = useMemo(() => pitchMarkings(), []);
  const colors = useMemo(() => markerColors(script), [script]);

  useEffect(() => {
    const pitch = pitchRef.current;
    if (!pitch) return;
    const players = pitch.querySelectorAll<HTMLSpanElement>("[data-player]");
    const refereeMarker = pitch.querySelector<HTMLSpanElement>("[data-referee]");
    const ballMarker = pitch.querySelector<HTMLSpanElement>("[data-ball]");
    const shadowMarker = pitch.querySelector<HTMLSpanElement>("[data-ball-shadow]");
    const track = createBallTracker(script);
    let frame: number;
    let previous = NaN;
    function draw() {
      const position = readPosition();
      if (position !== previous) {
        previous = position;
        const { ball, motion, action } = track(position);
        if (refereeMarker) {
          const referee = refereeAt(script, position, motion);
          move(refereeMarker, referee.x, referee.y);
        }
        const actor = action && position < action.t + action.duration ? action.actor : undefined;
        const holder = ballHolder(ball, motion.players);
        for (let i = 0; i < script.players.length; i++) {
          const player = script.players[i]!;
          const marker = players[i];
          const point = motion.players[player.id];
          if (!marker || !point) continue;
          const active = actor === player.id;
          move(marker, point.x, point.y);
          marker.style.scale = active && action ? String(1 + actionProgress(action, position) * 0.45) : "";
          marker.classList.toggle("z-10", active);
          marker.classList.toggle("ring-2", active);
          marker.classList.toggle("ring-brand-lime", active);
          marker.toggleAttribute("data-holder", holder === player.id);
        }
        if (ballMarker && shadowMarker) {
          const drawn = ballDisplay(ball, script.players.flatMap(({ id }) => motion.players[id] ?? []));
          move(ballMarker, drawn.ball.x, drawn.ball.y);
          move(shadowMarker, drawn.shadow.x, drawn.shadow.y);
          ballMarker.style.scale = String(drawn.scale);
          shadowMarker.style.opacity = drawn.airborne ? "0.55" : "0";
        }
      }
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frame);
  }, [script, readPosition]);

  const markerWidth = `${(MARKER_SIZE / VIEW_LENGTH) * 100}%`;
  const ballWidth = `${(BALL_SIZE / VIEW_LENGTH) * 100}%`;
  return (
    <div ref={pitchRef} className="relative aspect-[111/74] h-full max-w-full overflow-hidden rounded-md" style={{ backgroundImage: grass }} aria-hidden="true">
      <svg data-pitch-lines viewBox={`0 0 ${VIEW_LENGTH} ${VIEW_WIDTH}`} className="absolute inset-0 h-full w-full">
        <rect {...markings.outline} {...line} />
        <line x1={markings.halfway.x} x2={markings.halfway.x} y1={markings.halfway.y1} y2={markings.halfway.y2} {...line} />
        <circle {...markings.centerCircle} {...line} />
        <circle data-center-spot cx={markings.centerSpot.cx} cy={markings.centerSpot.cy} r={0.3} fill="var(--color-brand-silver)" fillOpacity={0.7} />
        {markings.ends.map((end) => (
          <g key={end.side}>
            <rect data-penalty-area {...end.penaltyArea} {...line} />
            <rect data-goal-area {...end.goalArea} {...line} />
            <circle data-penalty-spot cx={end.penaltySpot.cx} cy={end.penaltySpot.cy} r={0.3} fill="var(--color-brand-silver)" fillOpacity={0.7} />
            <path data-penalty-arc d={end.penaltyArc} {...line} />
            <rect data-goal {...end.goal} fill="var(--color-brand-silver)" fillOpacity={0.25} stroke="var(--color-brand-silver)" strokeWidth={0.25} />
          </g>
        ))}
        {markings.cornerArcs.map((d) => <path data-corner-arc key={d} d={d} {...line} />)}
      </svg>
      {script.players.map((player) => {
        const { background, text } = playerMarkerColors(colors, player);
        return (
          <span data-player key={player.id} data-side={player.side} data-goalkeeper={player.role === "GK" || undefined}
            style={{ width: markerWidth, backgroundColor: background, color: text }}
            className={`absolute grid aspect-square -translate-1/2 place-items-center border border-brand-charcoal text-[clamp(5px,1.4vw,12px)] font-bold leading-none ${player.role === "GK" ? "rounded-md" : "rounded-full"} after:absolute after:-bottom-1.5 after:hidden after:h-1.5 after:w-1.5 after:rounded-full after:bg-brand-lime after:content-[''] data-holder:after:block`}>
            {player.number}
          </span>
        );
      })}
      <span data-referee style={{ width: ballWidth }} className="absolute z-10 aspect-square -translate-1/2 rounded-full bg-brand-charcoal" />
      <span data-ball-shadow style={{ width: ballWidth, opacity: 0 }} className="absolute z-10 aspect-square -translate-1/2 rounded-full bg-brand-charcoal" />
      <span data-ball style={{ width: ballWidth }} className="absolute z-20 aspect-square -translate-1/2 rounded-full border border-brand-charcoal bg-brand-silver" />
    </div>
  );
});
