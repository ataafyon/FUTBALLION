import { loadClub } from "../../team-builder/lib/storage";
import { updateAppearance, type ClubAppearance, type LocalClub } from "./club";

// Kurulum sihirbazıyla aynı yerel kayıt.
const CLUB_KEY = "futballion.club.v1";

export function saveAppearance(club: LocalClub, appearance: ClubAppearance): LocalClub | null {
  const current = loadClub();
  if (!current || current.id !== club.id || current.createdAt !== club.createdAt) return null;

  const updated = updateAppearance(current, appearance);
  try {
    window.localStorage.setItem(CLUB_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return null;
  }
}
