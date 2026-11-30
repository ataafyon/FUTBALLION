import { CornerFlags } from "../stadium/goal/CornerFlag";
import { Goal } from "../stadium/goal/Goal";
import { GOAL_LINES } from "../stadium/goal/goal-layout";
import { FootballPitch } from "../stadium/pitch/FootballPitch";
import type { MowingPattern } from "../stadium/pitch/grass";

export type SceneColors = Record<"charcoal" | "deep" | "green" | "lime" | "silver", string>;

export function Field({ colors, lowQuality, ultra = false, pattern = "vertical" }: {
  colors: SceneColors; lowQuality: boolean; ultra?: boolean; pattern?: MowingPattern;
}) {
  return (
    <>
      <FootballPitch green={colors.green} silver={colors.silver} lowQuality={lowQuality} ultra={ultra} pattern={pattern} />
      <CornerFlags lime={colors.lime} charcoal={colors.charcoal} silver={colors.silver} lowQuality={lowQuality} />
      {GOAL_LINES.map((line) => <Goal key={line} line={line} lowQuality={lowQuality} />)}
    </>
  );
}
