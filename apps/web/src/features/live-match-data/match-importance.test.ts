import { DEMO_SCRIPT } from "@futballion/match-script";
import { expect, it } from "vitest";
import { extendedHighlights, matchImportance } from "./match-importance";

it("derbi ve sezonun son beş haftası en az 0,7 önem verir", () => {
  const input = { derby: true, round: 26 };
  expect(matchImportance(input)).toBeGreaterThanOrEqual(0.7);
  expect(matchImportance(input)).toBe(matchImportance({ ...input }));
  expect(matchImportance({ ...input, scoreGap: 0, pointsGap: 0, inTitleOrRelegationRace: true })).toBe(1);
  expect(matchImportance({ round: 25, scoreGap: 4, pointsGap: 10 })).toBe(0);
});

it("uzak şutu ancak yayınlandıktan sonra uzatır", () => {
  const action = { ...DEMO_SCRIPT.actions[0]!, kind: "shot", side: "home", ball: {
    from: { x: 75, y: 34 }, to: { x: 105, y: 34 }, height: 1,
  } } as const;
  const script = { ...DEMO_SCRIPT, actions: [action] };
  expect(extendedHighlights(script, { derby: true }, action.t + action.duration - 1)).toEqual([]);
  expect(extendedHighlights(script, { derby: true }, action.t + action.duration)).toEqual([action.t]);
});
