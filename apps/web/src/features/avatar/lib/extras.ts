// Ayakkabı ve vesikalık foto: oyuncu verisinde (packages/shared → PlayerAppearance) henüz alanı yok.
// Ortak tipe dokunmamak için avatar özelliğinin kendi tarayıcı kaydında saklanır.
// Supabase gelince PM bunları oyuncu verisine taşıyacak.

export const AVATAR_KEY = "futballion.avatar.v1";
/** 128×128 JPEG veri adresi ~10–20 bin karakter; üst sınır depoyu korumak için. */
export const PHOTO_MAX_CHARS = 60_000;
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const SHOE_COUNT = 6;

export interface AvatarExtras {
  shoe: number;
  photo?: string;
}

/** Anahtar: sihirbazda taslak oyuncunun `key`'i ya da kurulmuş kulüpte oyuncunun `id`'si. */
export type AvatarStore = Record<string, AvatarExtras>;

export const DEFAULT_EXTRAS: AvatarExtras = { shoe: 0 };

export function isValidPhoto(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= PHOTO_MAX_CHARS &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

function isValidShoe(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < SHOE_COUNT;
}

/** Tarayıcıdan okunan kaydı doğrular; bozuk girdiler atlanır. */
export function parseStore(raw: string | null): AvatarStore {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const store: AvatarStore = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      // "__proto__" anahtarı nesnenin kendisini bozar; kayıt anahtarı olarak kabul edilmez.
      if (key === "__proto__") continue;
      const v = value as Partial<AvatarExtras> | null;
      if (!v || !isValidShoe(v.shoe)) continue;
      store[key] = isValidPhoto(v.photo) ? { shoe: v.shoe, photo: v.photo } : { shoe: v.shoe };
    }
    return store;
  } catch {
    return {};
  }
}

export function withShoe(store: AvatarStore, key: string, shoe: number): AvatarStore {
  if (!isValidShoe(shoe)) return store;
  return { ...store, [key]: { ...(store[key] ?? DEFAULT_EXTRAS), shoe } };
}

/** photo = null fotoğrafı kaldırır. Geçersiz foto kaydı değiştirmez. */
export function withPhoto(store: AvatarStore, key: string, photo: string | null): AvatarStore {
  const current = store[key] ?? DEFAULT_EXTRAS;
  if (photo === null) return { ...store, [key]: { shoe: current.shoe } };
  if (!isValidPhoto(photo)) return store;
  return { ...store, [key]: { ...current, photo } };
}

/** Silinen oyuncuların kayıtlarını temizler (sadece verilen anahtarlar kalır). */
export function pruneStore(store: AvatarStore, keep: readonly string[]): AvatarStore {
  const allowed = new Set(keep);
  return Object.fromEntries(Object.entries(store).filter(([k]) => allowed.has(k)));
}

/**
 * Kurulmuş kulüpteki oyuncunun ekstraları.
 * Önce oyuncu id'siyle bakar; yoksa id'deki sıra numarasından ("...-p7" → 7. oyuncu)
 * sihirbaz taslağındaki anahtarı bulur (kulüp, taslaktaki sırayla kurulur).
 */
export function resolveExtras(store: AvatarStore, playerId: string, draftKeys: readonly string[] = []): AvatarExtras {
  const direct = store[playerId];
  if (direct) return direct;
  const match = /-p(\d+)$/.exec(playerId);
  const draftKey = match ? draftKeys[Number(match[1]) - 1] : undefined;
  return (draftKey && store[draftKey]) || DEFAULT_EXTRAS;
}

/** Dosya kurallara uyuyorsa null, uymuyorsa Türkçe hata mesajı. */
export function validatePhotoFile(file: { type: string; size: number }): string | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return "Sadece PNG, JPG veya WEBP yükleyebilirsin.";
  if (file.size > PHOTO_MAX_BYTES) return "Fotoğraf en fazla 8 MB olabilir.";
  return null;
}

// --- Tarayıcı ---

export function loadAvatarStore(): AvatarStore {
  try {
    return parseStore(window.localStorage.getItem(AVATAR_KEY));
  } catch {
    return {};
  }
}

/** Depo doluysa false döner (çok fazla foto). */
export function saveAvatarStore(store: AvatarStore): boolean {
  try {
    window.localStorage.setItem(AVATAR_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
