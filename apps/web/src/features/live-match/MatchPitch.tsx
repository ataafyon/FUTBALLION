import type { MatchScript, ScriptAction } from "@futballion/match-script";
import { positionsAt } from "@futballion/match-motion";
import { PITCH_LENGTH, PITCH_WIDTH } from "../match-3d/scene/geometry";
import { actionProgress } from "./lib/clock";

export interface MatchSceneProps {
  script: MatchScript;
  position: number;
  action?: ScriptAction;
}

export function MatchPitch({ script, position, action }: MatchSceneProps) {
  const { ball, players } = positionsAt(script, position);

  return (
    <div className="relative aspect-[105/68] h-full max-w-full overflow-hidden rounded-md border border-brand-silver/50 bg-brand-deep" aria-hidden="true">
      <div className="absolute inset-y-0 left-1/2 border-l border-brand-silver/50" />
      <div className="absolute left-1/2 top-1/2 aspect-square w-[17%] -translate-1/2 rounded-full border border-brand-silver/50" />
      <div className="absolute left-0 top-[20%] h-[60%] w-[16%] border-y border-r border-brand-silver/50" />
      <div className="absolute right-0 top-[20%] h-[60%] w-[16%] border-y border-l border-brand-silver/50" />
      {script.players.map((player) => {
        const point = players[player.id];
        const activeAction = action && player.id === action.actor && position >= action.t && position < action.t + action.duration
          ? action
          : undefined;
        const progress = activeAction ? actionProgress(activeAction, position) : 0;
        return (
          <span
            key={player.id}
            className={`absolute grid aspect-square w-[4%] -translate-1/2 place-items-center rounded-sm border border-brand-charcoal text-[clamp(5px,1.5vw,12px)] font-bold leading-none text-brand-charcoal ${player.side === "home" ? "bg-brand-lime" : "bg-brand-silver"} ${activeAction ? "z-10 ring-2 ring-brand-lime" : ""}`}
            style={{
              left: `${point.x / PITCH_LENGTH * 100}%`,
              top: `${point.y / PITCH_WIDTH * 100}%`,
              scale: 1 + progress * 0.45,
            }}
          >
            {player.number}
          </span>
        );
      })}
      <span
        className="absolute z-20 aspect-square w-[2%] -translate-1/2 rounded-full border border-brand-charcoal bg-brand-silver"
        style={{ left: `${ball.x / PITCH_LENGTH * 100}%`, top: `${ball.y / PITCH_WIDTH * 100}%` }}
      />
    </div>
  );
}
