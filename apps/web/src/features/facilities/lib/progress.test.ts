import { describe, expect, it } from "vitest";
import { constructionProgress } from "./progress";

describe("constructionProgress", () => {
  const now = new Date("2026-12-01T12:00:00Z");

  it("bozuk bitiş zamanında NaN yerine bitmiş inşaat gösterir", () => {
    expect(constructionProgress(1, "geçersiz", now)).toEqual({ percent: 100, remaining: "00:00:00" });
  });

  it("süresi geçmiş inşaatı yüzde 100 gösterir", () => {
    expect(constructionProgress(1, "2026-11-30T12:00:00Z", now)).toEqual({ percent: 100, remaining: "00:00:00" });
  });
});
