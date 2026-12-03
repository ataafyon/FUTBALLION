import { DEMO_SCRIPT } from "@futballion/match-script";
import { expect, it } from "vitest";
import { extendedTimeline } from "./extended-playback";

it("orta önemdeki anı uzatır ve sahneyi aynı kaynak zamanıyla oynatır", () => {
  const action = DEMO_SCRIPT.actions[1]!;
  const position = action.t;
  const playback = { position, anchoredAt: 0, rate: 1, playing: true, followingLive: false } as const;
  const read = extendedTimeline(DEMO_SCRIPT, [position], playback, Infinity, false, false);
  expect(read(action.duration).sceneTimeMs).toBeCloseTo(position + action.duration / 1.5);
  expect(read(action.duration * 1.5 + 50).sceneTimeMs).toBeCloseTo(position + action.duration + 50);

  const live = extendedTimeline(DEMO_SCRIPT, [position], { ...playback, rate: 4 }, position, false, true);
  expect(live(200).sceneTimeMs).toBeLessThanOrEqual(position + 200);
});
