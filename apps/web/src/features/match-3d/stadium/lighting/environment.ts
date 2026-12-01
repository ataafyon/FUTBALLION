export type Lighting = "day" | "evening" | "night";
export type Weather = "clear" | "cloudy" | "rain" | "fog";

const kickoffHour = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul", hour: "numeric", hourCycle: "h23",
});

export function lightingFor(kickoffAt?: number | string): Lighting {
  const time = typeof kickoffAt === "string" ? Date.parse(kickoffAt) : kickoffAt;
  if (time === undefined || !Number.isFinite(time)) return "night";
  const hour = Number(kickoffHour.format(time));
  if (hour >= 9 && hour < 14) return "day";
  if (hour >= 14 && hour < 19) return "evening";
  return "night";
}

export function matchVisualSeed(id: string) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

export function weatherFor(matchId: string): Weather {
  const percentile = matchVisualSeed(matchId) % 100;
  if (percentile < 60) return "clear";
  if (percentile < 85) return "cloudy";
  if (percentile < 95) return "rain";
  return "fog";
}
