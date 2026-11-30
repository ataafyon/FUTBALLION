import type { ScriptAction } from "@futballion/match-script";
import { expect, it } from "vitest";
import { buildLivePlayback, type Broadcast } from "./broadcast";

it("ikinci yarıyı kendi yayın saatinde başlatır ve tekrar izleme süresine arayı katmaz", () => {
  const firstStart = Date.parse("2026-12-01T15:00:00Z");
  const secondStart = firstStart + 300_000;
  const action: ScriptAction = {
    id: "a46", minute: 46, t: 0, duration: 2000, side: "away",
    kind: "kickoff", highlight: true, commentary: "İkinci yarı başladı.", score: { home: 0, away: 0 },
  };
  const broadcast: Broadcast = {
    now: new Date(secondStart).toISOString(), homeId: "home",
    halftimeStarts: new Date(firstStart + 110_000).toISOString(),
    halftimeEnds: new Date(firstStart + 290_000).toISOString(),
    players: [], lineups: undefined, manager: null, finished: false,
    halves: [
      { start: new Date(firstStart).toISOString(), duration: 110_000, actions: [], events: [], substitutes: [] },
      { start: new Date(secondStart).toISOString(), duration: 100_000, actions: [action], events: [], substitutes: [] },
    ],
  };
  const team = { name: "Kuzeyova", shortName: "KZY", primaryColor: "#0B3D2E", secondaryColor: "#C9D1D9" };
  const { script, startAt } = buildLivePlayback(broadcast, { matchId: "mac", home: team, away: team });
  expect(script.durationMs).toBe(210_000);
  expect(script.actions).toEqual([{ ...action, t: 110_000 }]);
  expect(startAt + script.actions[0]!.t).toBe(secondStart);
});
