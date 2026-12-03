// Kulüp verisi şimdilik sadece bu tarayıcıda saklanır (kolaylık için).
// Kalıcı kayıt ve sunucu doğrulaması #3 (Supabase) ile gelecek; o zaman bu dosya değişecek.

import { defaultRoleForPosition, type Crest, type KitColors, type Player, type Position } from "@futballion/shared";
import { draftToPlayers } from "./to-players";
import type { ClubDraft, PlayerDraft } from "./types";

const DRAFT_KEY = "futballion.clubDraft.v2";
const CLUB_KEY = "futballion.club.v1";

/** Kurulumu tamamlanmış kulüp. */
export interface SavedClub {
  id: string;
  name: string;
  shortName: string;
  crest: Crest;
  kits: { home: KitColors };
  players: Player[];
  createdAt: string;
}

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Kayıttaki oyuncu listesinden yalnızca nesne olan kayıtları alır; bozuk kayıt sayfayı çökertmez. */
function playerRecords<T extends object>(players: unknown): T[] {
  return Array.isArray(players) ? players.filter((player): player is T => typeof player === "object" && player !== null) : [];
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Depolama kapalıysa sessizce geç.
  }
}

export function loadDraft(): Partial<ClubDraft> | null {
  const draft = read<Partial<Omit<ClubDraft, "players">> & {
    players?: (Omit<PlayerDraft, "role"> & { role?: PlayerDraft["role"]; position?: Position })[];
  }>(DRAFT_KEY);
  if (!draft) return null;
  const { players, ...club } = draft;
  if (!players) return club;

  return {
    ...club,
    players: playerRecords<NonNullable<typeof players>[number]>(players).map(({ position, ...player }) => ({
      ...player,
      role: player.role ?? defaultRoleForPosition(position ?? "MF"),
    })),
  };
}

export function saveDraft(draft: ClubDraft) {
  write(DRAFT_KEY, draft);
}

export function loadClub(): SavedClub | null {
  const club = read<Omit<SavedClub, "players"> & {
    players?: (Omit<Player, "role"> & Partial<Pick<Player, "role">>)[];
  }>(CLUB_KEY);
  if (!club) return null;
  return {
    ...club,
    players: playerRecords<NonNullable<typeof club.players>[number]>(club.players).map((player) => ({
      ...player,
      role: player.role ?? defaultRoleForPosition(player.position),
    })),
  };
}

/** Taslağı kurulmuş kulübe çevirip saklar. Mevki ve yaş bundan sonra kilitlidir. */
export function saveClubFromDraft(draft: ClubDraft): SavedClub {
  const id = "local-club";
  const club: SavedClub = {
    id,
    name: draft.name.trim(),
    shortName: draft.shortName,
    crest: draft.crest,
    kits: { home: { primary: draft.primaryColor, secondary: draft.secondaryColor } },
    players: draftToPlayers(draft.players, id),
    createdAt: new Date().toISOString(),
  };
  write(CLUB_KEY, club);
  return club;
}
