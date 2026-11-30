import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FAIRPLAY_RULES } from "./rules";

const migration = readFileSync(new URL("../../../supabase/migrations/20261201170000_fairplay.sql", import.meta.url), "utf8");

describe("veritabanı fairplay eşikleri", () => {
  it("FAIRPLAY_RULES ile aynı kalır", () => {
    const rules = migration.match(/select '(\{"overpricedRatio":[^']+\})'::jsonb;/)?.[1];
    expect(JSON.parse(rules ?? "{}")).toEqual(FAIRPLAY_RULES);
  });
});
