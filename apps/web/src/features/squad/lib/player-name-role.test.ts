import { describe, expect, it } from "vitest";
import { fullName, getPlayerRole } from "./squad";

describe("oyuncu adı ve rolü", () => {
  it("ad ve soyadı arada boşlukla birleştirir", () => {
    expect(fullName({ firstName: "Ali", lastName: "Kaya" })).toBe("Ali Kaya");
  });

  it("kayıtlı rolü kullanır, rol yoksa mevkinin varsayılan rolünü verir", () => {
    expect(getPlayerRole({ position: "DF", role: "LB" })).toBe("LB");
    expect(getPlayerRole({ position: "GK" })).toBe("GK");
    expect(getPlayerRole({ position: "DF" })).toBe("CB");
    expect(getPlayerRole({ position: "MF" })).toBe("CM");
    expect(getPlayerRole({ position: "FW" })).toBe("ST");
  });
});
