import { describe, expect, it } from "vitest";
import { DEFAULT_CREST } from "../../crest/lib/options";
import { toFixtureClub } from "./remote-fixtures";

describe("toFixtureClub", () => {
  const row = { id: "yildiz", name: "Yıldız FK", short_name: "YLD", crest: DEFAULT_CREST };

  it("veritabanı satırını fikstür kulübüne çevirir ve menajerin kulübünü işaretler", () => {
    expect(toFixtureClub(row, "yildiz")).toEqual({
      id: "yildiz", name: "Yıldız FK", shortName: "YLD", crest: DEFAULT_CREST, isUser: true,
    });
    expect(toFixtureClub(row, "baska").isUser).toBe(false);
  });
});
