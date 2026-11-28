import type { Tactic } from "@futballion/shared";
import type { SavedClub } from "../../team-builder/lib/storage";
import { validateTactic } from "./lineup";

function key(club: SavedClub) {
  return `futballion.tactic.v1.${club.id}.${club.createdAt}`;
}

export function loadTactic(club: SavedClub): Tactic | null {
  try {
    const raw = window.localStorage.getItem(key(club));
    const value: unknown = raw ? JSON.parse(raw) : null;
    return validateTactic(value, club.id, club.players) ? value : null;
  } catch {
    return null;
  }
}

export function saveTactic(club: SavedClub, tactic: Tactic): boolean {
  if (!validateTactic(tactic, club.id, club.players)) return false;
  try {
    window.localStorage.setItem(key(club), JSON.stringify(tactic));
    return true;
  } catch {
    return false;
  }
}
