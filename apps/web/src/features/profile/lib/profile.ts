// Profil adı ve demo deposu için ortak kurallar.

export const MANAGER_NAME_MIN = 3;
export const MANAGER_NAME_MAX = 20;
/** Tarayıcıdaki tüm oyun verileri bu önekle saklanır. */
export const STORAGE_PREFIX = "futballion.";
export const PROFILE_KEY = `${STORAGE_PREFIX}profile.v1`;

export type NameCheck = { ok: true; name: string } | { ok: false; error: string };

/** Menajer adını temizler (baştaki/sondaki ve çift boşluklar) ve 3–20 karakter kuralını denetler. */
export function validateManagerName(raw: string): NameCheck {
  const name = raw.trim().replace(/\s+/g, " ");
  const length = [...name].length;
  if (length < MANAGER_NAME_MIN) return { ok: false, error: `Ad en az ${MANAGER_NAME_MIN} karakter olmalı.` };
  if (length > MANAGER_NAME_MAX) return { ok: false, error: `Ad en fazla ${MANAGER_NAME_MAX} karakter olabilir.` };
  return { ok: true, name };
}

/** Silinecek demo anahtarları: sadece "futballion." ile başlayanlar. */
export function demoKeys(keys: readonly string[]): string[] {
  return keys.filter((k) => k.startsWith(STORAGE_PREFIX));
}

/** Depodaki tüm anahtarlar (Storage arayüzü üzerinden, test edilebilir). */
export function storageKeys(storage: Pick<Storage, "length" | "key">): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key !== null) keys.push(key);
  }
  return keys;
}

/** Oyun verilerini siler, başka sitelerin/uygulamaların anahtarlarına dokunmaz. Silinen sayıyı döner. */
export function clearDemoData(storage: Pick<Storage, "length" | "key" | "removeItem">): number {
  const keys = demoKeys(storageKeys(storage));
  for (const key of keys) storage.removeItem(key);
  return keys.length;
}

/**
 * Tarayıcı deposunu döndürür. Çerezler/site verisi engelliyse `window.localStorage`
 * okunurken hata fırlatır; bu durumda null döner.
 */
export function browserStorage(read: () => Storage = () => window.localStorage): Storage | null {
  try {
    return read();
  } catch {
    return null;
  }
}

export function loadManagerName(storage: Pick<Storage, "getItem">): string {
  try {
    const raw = storage.getItem(PROFILE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { name?: unknown }) : null;
    return typeof parsed?.name === "string" ? parsed.name : "";
  } catch {
    return "";
  }
}

export function saveManagerName(storage: Pick<Storage, "setItem">, name: string): void {
  storage.setItem(PROFILE_KEY, JSON.stringify({ name }));
}
