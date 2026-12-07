import { LIVE_MATCH_OPENS_BEFORE_MS } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { getMatchTiming, liveMatchOpensAt } from "./timing";

const kickoff = Date.parse("2026-12-10T18:00:00Z");

describe("canlı maç sayfasının açılışı", () => {
  it("başlama saatinden 5 dakika önce açılır", () => {
    expect(LIVE_MATCH_OPENS_BEFORE_MS).toBe(5 * 60_000);
    expect(liveMatchOpensAt(kickoff)).toBe(kickoff - 5 * 60_000);
  });

  it("açılıştan hemen önce kapalı, açılış anında bekleme durumunda olur", () => {
    const opens = liveMatchOpensAt(kickoff);
    expect(getMatchTiming(kickoff, 1000, opens - 1).phase).toBe("closed");
    expect(getMatchTiming(kickoff, 1000, opens).phase).toBe("scheduled");
  });
});
