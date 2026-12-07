import { describe, expect, it } from "vitest";
import { formatRoundLabel } from "./table";

describe("hafta yazısı", () => {
  it("maç oynanmadıysa bunu yazar", () => {
    expect(formatRoundLabel(0)).toBe("Henüz maç oynanmadı");
  });

  it("hafta numarasını varsayılan veya verilen ekle yazar", () => {
    expect(formatRoundLabel(5)).toBe("5. hafta sonu");
    expect(formatRoundLabel(30, "")).toBe("30. hafta");
  });
});
