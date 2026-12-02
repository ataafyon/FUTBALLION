import { DEMO_SCRIPT } from "@futballion/match-script";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { LiveMatch } from "./LiveMatch";
import { useMatchClock } from "./useMatchClock";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("./useMatchClock");
vi.mock("../match-3d/audio/MatchAudio", () => ({
  MatchAudio: ({ playing }: { playing: boolean }) => <output data-playing={playing} />,
}));

const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
const position = goal.t + goal.duration;

it.each([true, false])("tekrar durumu %s iken maç sesini doğru ayarlar", (replaying) => {
  const replayGoal = replaying ? goal : undefined;
  vi.mocked(useMatchClock).mockReturnValue({
    position,
    limit: DEMO_SCRIPT.durationMs,
    replayGoal,
    waiting: false,
    playing: true,
    rate: 1,
    followingLive: false,
    readPosition: () => position,
    readCameraFrame: () => ({ sceneTimeMs: position, liveTimeMs: position, replayGoal }),
    togglePlaying: vi.fn(),
    setRate: vi.fn(),
    seek: vi.fn(),
    goLive: vi.fn(),
  });
  expect(renderToStaticMarkup(<LiveMatch script={DEMO_SCRIPT} />)).toContain(`data-playing="${!replaying}"`);
});
