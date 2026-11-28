import { ATTRIBUTE_MAX, ATTRIBUTE_MIN, type AttributeKey, type PlayerAttributes, type Position } from "@futballion/shared";

export const POSITION_WEIGHTS: Readonly<Record<Position, readonly (readonly [AttributeKey, number])[]>> = {
  GK: [["reflexes", 0.30], ["handling", 0.25], ["goalkeeperPositioning", 0.25], ["positioning", 0.10], ["decisions", 0.10]],
  DF: [["tackling", 0.25], ["marking", 0.20], ["heading", 0.15], ["positioning", 0.20], ["strength", 0.10], ["pace", 0.10]],
  MF: [["passing", 0.25], ["decisions", 0.20], ["dribbling", 0.15], ["stamina", 0.15], ["positioning", 0.15], ["tackling", 0.10]],
  FW: [["finishing", 0.30], ["shotPower", 0.20], ["dribbling", 0.15], ["pace", 0.15], ["positioning", 0.10], ["heading", 0.10]],
};

export function ratingFromAttributes(position: Position, attributes: PlayerAttributes): number {
  const rating = POSITION_WEIGHTS[position].reduce(
    (sum, [attribute, weight]) => sum + attributes[attribute] * weight,
    0,
  );
  return Math.min(ATTRIBUTE_MAX, Math.max(ATTRIBUTE_MIN, Math.round(rating)));
}
