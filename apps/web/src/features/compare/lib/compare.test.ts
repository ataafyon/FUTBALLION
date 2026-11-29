import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { compareAttributes, formatDifference, radarPoints } from "./compare";

describe("compareAttributes", () => {
  it("compares all 17 attributes in five groups and identifies the leaders", () => {
    const a = { ...STARTING_ATTRIBUTES, finishing: 53 };
    const b = { ...STARTING_ATTRIBUTES, tackling: 52 };
    const groups = compareAttributes(a, b);

    expect(groups.flatMap((group) => group.rows)).toHaveLength(17);
    expect(groups.map((group) => group.leader)).toEqual(["a", "b", null, null, null]);
    expect(groups[0].averageA).toBe(50.6);
    expect(groups[0].rows[0]).toMatchObject({ key: "finishing", a: 53, b: 50, difference: 3 });
    expect(groups[1].rows[0]).toMatchObject({ key: "tackling", difference: -2 });
  });

  it("preserves a group lead smaller than one point", () => {
    const a = { ...STARTING_ATTRIBUTES, finishing: 51 };
    expect(compareAttributes(a, STARTING_ATTRIBUTES)[0].leader).toBe("a");
  });

  it("shows trained (fractional) attributes as whole numbers and diffs what is shown", () => {
    const a = { ...STARTING_ATTRIBUTES, finishing: 50.09023409506306, passing: 52.6 };
    const b = { ...STARTING_ATTRIBUTES, finishing: 49.8, passing: 50.3 };
    const [attack] = compareAttributes(a, b);
    expect(attack!.rows[0]).toMatchObject({ key: "finishing", a: 50.09023409506306, shownA: 50, shownB: 50, difference: 0 });
    expect(attack!.rows.find((row) => row.key === "passing")).toMatchObject({ shownA: 53, shownB: 50, difference: 3 });
    expect(formatDifference(attack!.rows[0]!.difference)).toBe("0");
    expect(attack!.leader).toBe("a");
  });
});

describe("radarPoints", () => {
  it("starts at the top and scales the vertices clockwise", () => {
    const points = radarPoints([100, 50, 25, 0], 100, 80);
    const expected = [[100, 20], [140, 100], [100, 120], [100, 100]];
    for (const [index, [x, y]] of expected.entries()) {
      expect(points[index].x).toBeCloseTo(x);
      expect(points[index].y).toBeCloseTo(y);
    }
  });
});

it("formats the first player's signed advantage", () => {
  expect([3, -2, 0].map(formatDifference)).toEqual(["+3", "−2", "0"]);
});
