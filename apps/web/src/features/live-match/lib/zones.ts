import type { MatchEvent, Zone } from "@futballion/shared";
import { PITCH_BANDS, PITCH_LANES } from "@futballion/shared";
import { PITCH_CENTER, type Side } from "@futballion/match-script";

const FORMATION_DEPTHS = [2, 23, 32, 40, 49, 57];

/** Motor bölgelerini dizilişin görsel temel noktalarına dönüştürür. */
export function zonePoint(zone: Zone, side: Side) {
  const x = FORMATION_DEPTHS[zone.band];
  const y = (zone.lane - 2) * 12;
  return side === "home"
    ? { x, y: PITCH_CENTER.y + y }
    : { x: 2 * PITCH_CENTER.x - x, y: PITCH_CENTER.y - y };
}

// Eski maç kayıtlarında ve ortak olay tipinde bölge alanı bulunmayabilir.
export function eventZone(event: MatchEvent): Zone | undefined {
  const zone = (event as MatchEvent & { zone?: Zone }).zone;
  if (zone && Number.isInteger(zone.band) && zone.band >= 0 && zone.band < PITCH_BANDS
    && Number.isInteger(zone.lane) && zone.lane >= 0 && zone.lane < PITCH_LANES) return zone;
}
