/** Aynı tarayıcıdan art arda yeni üyelik başvurusunu yavaşlatır. */
export const REGISTRATION_COOLDOWN_MS = 60_000;
const KEY = "futballion:registration-attempt";

type Store = Pick<Storage, "getItem" | "setItem">;

/** Yeni başvuruya kalan süre (ms); 0 ise hemen başvurulabilir. */
export function registrationCooldownLeft(store: Store, now: number): number {
  const last = Number(store.getItem(KEY));
  if (!Number.isFinite(last) || last <= 0) return 0;
  return Math.max(0, REGISTRATION_COOLDOWN_MS - (now - last));
}

/** Bekleme yalnızca başvuru sunucuda kabul edildiğinde başlar. */
export function startRegistrationCooldown(store: Store, now: number): void {
  store.setItem(KEY, String(now));
}
