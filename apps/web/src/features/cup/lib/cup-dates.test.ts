import { describe, expect, it } from "vitest";
import { cupRoundDates } from "./bracket";

const league = (round: number, kickoffAt: string) => ({ kind: "league", round, kickoffAt });

describe("kupa turu tarihleri", () => {
  it("ilgili lig haftasının ilk maçından bir gün sonrasını verir", () => {
    expect(cupRoundDates([
      league(4, "2026-12-10T19:00:00Z"),
      league(4, "2026-12-10T07:00:00Z"),
      league(11, "2026-12-20T07:00:00Z"),
      { kind: "cup", round: 19, kickoffAt: "2026-12-01T07:00:00Z" },
    ])).toEqual(["2026-12-11T07:00:00.000Z", "2026-12-21T07:00:00.000Z", null, null]);
  });

  it("bozuk maç saatini atlar, sayfayı çökertmez", () => {
    const dates = () => cupRoundDates([
      league(4, "bozuk"),
      league(4, "2026-12-10T07:00:00Z"),
      league(11, ""),
    ]);
    expect(dates).not.toThrow();
    expect(dates()).toEqual(["2026-12-11T07:00:00.000Z", null, null, null]);
  });
});
