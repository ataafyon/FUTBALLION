import { loadClub } from "../../team-builder/lib/storage";
import type { LocalSeason } from "./types";

const KEY = "futballion.season.v1";

export function loadSeason(): LocalSeason | null {
  if (!loadClub()) return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    const season = raw ? (JSON.parse(raw) as LocalSeason) : null;
    return season?.version === 1 ? season : null;
  } catch {
    return null;
  }
}

export function saveSeason(season: LocalSeason | null): void {
  try {
    if (season) window.localStorage.setItem(KEY, JSON.stringify(season));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Depolama kapalıysa sezon sadece bu sayfada yaşar.
  }
}
