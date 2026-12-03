import { describe, expect, it } from "vitest";
import { registrationCooldownLeft, startRegistrationCooldown } from "./registration-cooldown";

function memoryStore() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

describe("üyelik başvurusu beklemesi", () => {
  it("hiç başvuru yokken ya da başarısız denemeden sonra beklemez", () => {
    const store = memoryStore();
    expect(registrationCooldownLeft(store, 1_000_000)).toBe(0);
    store.setItem("futballion:registration-attempt", "bozuk");
    expect(registrationCooldownLeft(store, 1_000_000)).toBe(0);
  });

  it("başarılı başvurudan sonra 60 saniye bekletir", () => {
    const store = memoryStore();
    startRegistrationCooldown(store, 1_000_000);
    expect(registrationCooldownLeft(store, 1_000_000)).toBe(60_000);
    expect(registrationCooldownLeft(store, 1_045_000)).toBe(15_000);
    expect(registrationCooldownLeft(store, 1_060_000)).toBe(0);
  });
});
