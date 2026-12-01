export function isCriticalMoment(minute: number, derby: boolean, moment?: "penalty" | "clear_chance" | "corner" | "free_kick") {
  return derby || minute > 80 || moment === "penalty" || moment === "clear_chance";
}
