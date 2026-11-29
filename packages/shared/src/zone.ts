export const PITCH_BANDS = 6;
export const PITCH_LANES = 5;

export type Zone = { band: 0 | 1 | 2 | 3 | 4 | 5; lane: 0 | 1 | 2 | 3 | 4 };

export function mirrorZone({ band, lane }: Zone): Zone {
  return {
    band: (PITCH_BANDS - 1 - band) as Zone["band"],
    lane: (PITCH_LANES - 1 - lane) as Zone["lane"],
  };
}

export function zoneDistance(a: Zone, b: Zone): number {
  return Math.max(Math.abs(a.band - b.band), Math.abs(a.lane - b.lane));
}
