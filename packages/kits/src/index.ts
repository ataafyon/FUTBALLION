import { BLACK, WHITE, colorDifference, numberColor } from "./color";

export { colorDifference, numberColor } from "./color";

export const MIN_KIT_DIFFERENCE = 30;
export const PITCH_COLOR = "#0b3d2e";

export interface TeamColors {
  primaryColor: string;
  secondaryColor: string;
}

export interface ShirtColors {
  color: string;
  numberColor: ReturnType<typeof numberColor>;
}

export interface MatchKitColors {
  home: ShirtColors;
  away: ShirtColors;
  homeGoalkeeper: ShirtColors;
  awayGoalkeeper: ShirtColors;
}

const NEUTRAL_SHIRTS = [WHITE, BLACK];
// Bu beş rengin birbirine farkı eşik değerinin iki katından büyüktür.
// Böylece sahadaki her forma en fazla bir adayı eler.
const GOALKEEPER_SHIRTS = ["#ffff00", "#0000ff", "#ff0000", ...NEUTRAL_SHIRTS];

function selectShirt(candidates: readonly string[], otherShirts: readonly string[]): string {
  const color = candidates.find((candidate) =>
    [PITCH_COLOR, ...otherShirts].every(
      (other) => colorDifference(candidate, other) >= MIN_KIT_DIFFERENCE,
    ),
  );
  if (color === undefined) {
    throw new Error("Kontrast eşiğini karşılayan forma rengi bulunamadı.");
  }
  return color;
}

function shirt(color: string): ShirtColors {
  return { color, numberColor: numberColor(color) };
}

/** MatchScript takım renklerinden oyuncu ve kaleci formalarını seçer. */
export function kitColors(home: TeamColors, away: TeamColors): MatchKitColors {
  const homeColor = selectShirt([home.primaryColor, home.secondaryColor, ...NEUTRAL_SHIRTS], []);
  const awayColor = selectShirt([away.primaryColor, away.secondaryColor, ...NEUTRAL_SHIRTS], [homeColor]);
  const homeGoalkeeper = selectShirt(GOALKEEPER_SHIRTS, [homeColor, awayColor]);
  const awayGoalkeeper = selectShirt(GOALKEEPER_SHIRTS, [homeColor, awayColor, homeGoalkeeper]);

  return {
    home: shirt(homeColor),
    away: shirt(awayColor),
    homeGoalkeeper: shirt(homeGoalkeeper),
    awayGoalkeeper: shirt(awayGoalkeeper),
  };
}
