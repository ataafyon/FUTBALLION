import { buildScript, DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it, vi } from "vitest";
import { ballAt, livePosition, matchFrame, playbackPosition, subscribeToClock, type Playback } from "./clock";

const playback: Playback = {
  position: 100, anchoredAt: 1_000, rate: 1, playing: true, followingLive: false,
};

describe("playbackPosition", () => {
  it.each([1, 2, 4] as const)("oynatma hızını uygular (%sx)", (rate) => {
    expect(playbackPosition({ ...playback, rate }, 2_000, 1_200)).toBe(100 + 200 * rate);
  });

  it("duraklatılan konumu korur ve maç sonunda durur", () => {
    expect(playbackPosition({ ...playback, playing: false }, 2_000, 9_000)).toBe(100);
    expect(playbackPosition(playback, 2_000, 9_000)).toBe(2_000);
  });

  it("canlı konumu mutlak başlangıçtan hesaplar ve ileri sarmayı sınırlar", () => {
    expect(livePosition(2_000, 1_050, 1_000)).toBe(0);
    expect(livePosition(2_000, 1_050, 9_000)).toBe(2_000);
    expect(playbackPosition({ ...playback, followingLive: true }, 2_000, 1_200, 1_050)).toBe(150);
    expect(playbackPosition({ ...playback, rate: 4 }, 2_000, 1_200, 1_050)).toBe(150);
  });
});

describe("matchFrame", () => {
  it("penaltı sonucunu oynatma zamanı gelince ayrı skora ekler", () => {
    const script = buildScript({
      homeTeamId: "home", awayTeamId: "away", homeGoals: 0, awayGoals: 0, events: [], extraTime: true,
      shootout: { home: 1, away: 0, kicks: [{ teamId: "home", playerId: "home-10", scored: true }] },
    }, DEMO_SCRIPT, DEMO_SCRIPT.players, 42);
    const outcome = script.actions.find(({ kind }) => kind === "shootout_result")!;
    expect(matchFrame(script, outcome.t - 1)).toMatchObject({ shootout: { home: 0, away: 0 }, kicks: [] });
    expect(matchFrame(script, outcome.t)).toMatchObject({
      extraTime: true, shootout: { home: 1, away: 0 }, score: { home: 0, away: 0 },
    });
  });
  it("başlangıçtan önce altyazı veya eylem göstermez", () => {
    expect(matchFrame(DEMO_SCRIPT, -1)).toMatchObject({ subtitles: [], action: undefined, minute: 0 });
  });

  it("tam eylem anında sahneyi ve son üç altyazıyı birlikte günceller", () => {
    const action = DEMO_SCRIPT.actions[3]!;
    expect(matchFrame(DEMO_SCRIPT, action.t - 1).subtitles).toEqual(DEMO_SCRIPT.actions.slice(0, 3));
    const frame = matchFrame(DEMO_SCRIPT, action.t);
    expect(frame.action).toBe(action);
    expect(frame.subtitles).toEqual(DEMO_SCRIPT.actions.slice(1, 4));
    expect(ballAt(DEMO_SCRIPT, frame.action, action.t)).toEqual(action.ball?.from);
    expect(ballAt(DEMO_SCRIPT, frame.action, action.t + action.duration)).toEqual(action.ball?.to);
    expect(matchFrame(DEMO_SCRIPT, 0).subtitles).toEqual(DEMO_SCRIPT.actions.slice(0, 1));
  });

  it("gol efektini gol anında, skoru ise eylem tamamlandığında gösterir", () => {
    const goal = DEMO_SCRIPT.actions.find((action) => action.kind === "goal")!;
    expect(matchFrame(DEMO_SCRIPT, goal.t - 1).goal).toBe(false);
    expect(matchFrame(DEMO_SCRIPT, goal.t)).toMatchObject({ goal: true, score: { home: 0, away: 0 } });
    expect(matchFrame(DEMO_SCRIPT, goal.t + goal.duration)).toMatchObject({ goal: false, score: { home: 1, away: 0 } });
  });

  it("sakin eylem sırasında olay akışına yeni bir satır eklemez", () => {
    const actions = DEMO_SCRIPT.actions.map((action) =>
      action.kind === "pass" ? { ...action, highlight: false, commentary: "" } : action);
    const pass = actions.find((action) => action.kind === "pass")!;
    const script = { ...DEMO_SCRIPT, actions };
    expect(matchFrame(script, pass.t).subtitles).toEqual(matchFrame(script, pass.t - 1).subtitles);
    expect(matchFrame(script, pass.t).action).toBe(pass);
  });
});

it("10 saniyede maç ekranına en fazla 50 saat güncellemesi gönderir", () => {
  vi.useFakeTimers();
  try {
    const publish = vi.fn();
    // Her yayın, ekranda en fazla bir saat kaynaklı render tetikler.
    const stop = subscribeToClock(publish);
    vi.advanceTimersByTime(10_000);
    expect(publish).toHaveBeenCalledTimes(41);
    stop();
    vi.advanceTimersByTime(1000);
    expect(publish).toHaveBeenCalledTimes(41);
  } finally {
    vi.useRealTimers();
  }
});
