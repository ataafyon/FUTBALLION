import { describe, expect, it } from "vitest";
import { focusAttributes, groupOf, groupPlayerIds, planSentence } from "./plan-ui";

const players = [
  { id: "k1", first_name: "A", last_name: "B", position: "GK" },
  { id: "d1", first_name: "C", last_name: "D", position: "DF" },
  { id: "d2", first_name: "E", last_name: "F", position: "DF" },
  { id: "m1", first_name: "G", last_name: "H", position: "MF" },
];

describe("antrenman planı arayüzü", () => {
  it("oyuncu grubunu kimliklere çevirir; tüm takım boş listedir", () => {
    expect(groupPlayerIds(players, "all", [])).toEqual([]);
    expect(groupPlayerIds(players, "DF", [])).toEqual(["d1", "d2"]);
    expect(groupPlayerIds(players, "custom", ["m1"])).toEqual(["m1"]);
  });

  it("kayıtlı oyuncu listesinden grubu bulur", () => {
    expect(groupOf(players, [])).toBe("all");
    expect(groupOf(players, ["d2", "d1"])).toBe("DF");
    expect(groupOf(players, ["d1"])).toBe("custom");
  });

  it("özet cümlesini ve çalışmanın geliştirdiği özellikleri yazar", () => {
    expect(planSentence("Salı", "all", 90, "medium", "attack", 0))
      .toEqual({ day: "Salı", who: "tüm takım", duration: "90 dakika orta", focus: "hücum" });
    expect(planSentence("Cuma", "custom", 60, "high", "goalkeeping", 3).who).toBe("3 oyuncu");
    expect(focusAttributes("physical")).toMatch(/,/);
  });
});
