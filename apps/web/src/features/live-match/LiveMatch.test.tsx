import { DEMO_SCRIPT } from "@futballion/match-script";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { REPLAY_WINDOW_MS } from "../match-3d/camera/replay-timeline";
import { LiveMatch } from "./LiveMatch";
import { useMatchClock } from "./useMatchClock";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("./useMatchClock");
vi.mock("../match-3d/audio/MatchAudio", () => ({
  MatchAudio: ({ playing }: { playing: boolean }) => <output data-playing={playing} />,
}));

const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
const position = goal.t + goal.duration;

it.each([true, false])("tekrar durumu %s iken etiketi, skoru ve sesi doğrular", (replaying) => {
  const replayGoal = replaying ? goal : undefined;
  const sceneTimeMs = replaying ? Math.max(0, position - REPLAY_WINDOW_MS) : position;
  vi.mocked(useMatchClock).mockReturnValue({
    position,
    limit: DEMO_SCRIPT.durationMs,
    replayGoal,
    awaitingHighlight: undefined,
    jump: undefined,
    waiting: false,
    playing: true,
    rate: 1,
    followingLive: false,
    readPosition: () => sceneTimeMs,
    readCameraFrame: () => ({ sceneTimeMs, liveTimeMs: position, replayGoal }),
    togglePlaying: vi.fn(),
    setRate: vi.fn(),
    seek: vi.fn(),
    goLive: vi.fn(),
  });
  const markup = renderToStaticMarkup(<LiveMatch script={DEMO_SCRIPT} />);
  expect(markup).toContain(`data-playing="${!replaying}"`);
  expect(markup).toContain(`aria-label="Skor ${goal.score.home} – ${goal.score.away}"`);
  if (replaying) {
    expect(markup).toContain(">TEKRAR</strong>");
  } else {
    expect(markup).not.toContain(">TEKRAR</strong>");
  }
});
