import type { MatchEvent, Zone } from "@futballion/shared";
import { mirrorZone, PITCH_BANDS, PITCH_LANES } from "@futballion/shared";
import type { Side } from "@futballion/match-script";
import { PITCH_LENGTH, PITCH_WIDTH } from "../../match-3d/scene/geometry";

export function zonePoint(zone: Zone, side: Side) {
  const { band, lane } = side === "away" ? mirrorZone(zone) : zone;
  return {
    x: (band + 0.5) * PITCH_LENGTH / PITCH_BANDS,
    y: (lane + 0.5) * PITCH_WIDTH / PITCH_LANES,
  };
}

// Eski maç kayıtlarında ve ortak olay tipinde bölge alanı bulunmayabilir.
export function eventZone(event: MatchEvent): Zone | undefined {
  const zone = (event as MatchEvent & { zone?: Zone }).zone;
  if (zone && Number.isInteger(zone.band) && zone.band >= 0 && zone.band < PITCH_BANDS
    && Number.isInteger(zone.lane) && zone.lane >= 0 && zone.lane < PITCH_LANES) return zone;
}
