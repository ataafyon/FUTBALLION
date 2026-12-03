import { describe, expect, it } from "vitest";
import { selectLiveFixture } from "./select-live-fixture";

const fixtures = [
  { id: "ilk", kickoff_at: "2026-12-01T18:00:00Z" },
  { id: "ikinci", kickoff_at: "2026-12-02T18:00:00Z" },
  { id: "ucuncu", kickoff_at: "2026-12-03T18:00:00Z" },
];

describe("selectLiveFixture", () => {
  it("başlamış maçların en sonuncusunu seçer", () => {
    expect(selectLiveFixture(fixtures, Date.parse("2026-12-02T18:30:00Z"))?.id).toBe("ikinci");
    expect(selectLiveFixture(fixtures, Date.parse("2026-12-02T18:00:00Z"))?.id).toBe("ikinci");
    expect(selectLiveFixture(fixtures, Date.parse("2026-12-09T00:00:00Z"))?.id).toBe("ucuncu");
  });

  it("hiçbir maç başlamadıysa ilk maçı, liste boşsa hiçbirini seçmez", () => {
    expect(selectLiveFixture(fixtures, Date.parse("2026-11-30T00:00:00Z"))?.id).toBe("ilk");
    expect(selectLiveFixture([], Date.parse("2026-12-02T18:30:00Z"))).toBeUndefined();
  });
});
