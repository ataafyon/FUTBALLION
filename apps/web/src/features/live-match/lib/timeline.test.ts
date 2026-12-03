import { simulateMatch } from "@futballion/engine";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import {
  MARKER_LEAD_MS, REWIND_MS, importantMoments, keyCommand, markerTarget, nextMomentTarget, rewindTarget, timelineMarkers,
} from "./timeline";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

function scriptFor(seed: number) {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
    id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
  })));
  return prepareMatchScript(`m${seed}`, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, players).script;
}

const MARKED = new Set(["goal", "yellow_card", "red_card", "shot", "header"]);

describe("zaman çubuğu işaretleri (GÖR-29)", () => {
  it("işaret sayısı oynatma sınırına kadar olan gol + kart + şut sayısına eşit (spoiler yok)", () => {
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      for (const limit of [0, script.durationMs / 4, script.durationMs / 2, script.durationMs]) {
        const expected = script.actions.filter(({ kind, t }) => MARKED.has(kind) && t <= limit);
        const markers = timelineMarkers(script, limit);
        expect(markers.map(({ id }) => id)).toEqual(limit > 0 ? expected.map(({ id }) => id) : []);
        for (const marker of markers) {
          expect(marker.left).toBeGreaterThanOrEqual(0);
          expect(marker.left).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it("işarete tıklayınca o anın 3 sn öncesine gidilir; 10 sn geri sıfırın altına inmez", () => {
    expect(markerTarget(10_000)).toBe(10_000 - MARKER_LEAD_MS);
    expect(markerTarget(1000)).toBe(0);
    expect(rewindTarget(25_000)).toBe(25_000 - REWIND_MS);
    expect(rewindTarget(4000)).toBe(0);
  });

  it("\"Sonraki önemli an\" konumu bir sonraki önemli anın t − 3000'ine taşır", () => {
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      const moments = importantMoments(script);
      expect(moments.length).toBeGreaterThan(0);
      for (const moment of moments) expect(moment.highlight).toBe(true);
      let position = 0;
      for (const moment of moments) {
        if (markerTarget(moment.t) <= position) continue;
        const target = nextMomentTarget(script, position, script.durationMs);
        expect(target).toBe(markerTarget(moment.t));
        position = target!;
      }
      expect(nextMomentTarget(script, position, script.durationMs)).toBeNull();
    }
  });

  it("önemli an, art arda gelen önemli eylemlerin ilkidir", () => {
    const script = scriptFor(3);
    for (const moment of importantMoments(script)) {
      const index = script.actions.indexOf(moment);
      expect(script.actions[index - 1]?.highlight ?? false).toBe(false);
    }
  });

  it("canlı maçta yayının önüne geçilmez: sınırdan sonraki an hedeflenmez", () => {
    const script = scriptFor(5);
    // Santra gibi ilk 3 sn içindeki anlar zaten başlangıçta; ondan sonraki ilk iki ana bakılır.
    const [first, second] = importantMoments(script).filter(({ t }) => markerTarget(t) > 0);
    expect(nextMomentTarget(script, 0, first!.t - 1)).toBeNull();
    expect(nextMomentTarget(script, 0, first!.t)).toBe(markerTarget(first!.t));
    expect(nextMomentTarget(script, markerTarget(first!.t), second!.t - 1)).toBeNull();
  });

  it("önemli eylem yoksa goller ve kartlar kullanılır", () => {
    const script = scriptFor(2);
    const plain = { actions: script.actions.map((action) => ({ ...action, highlight: false })) };
    expect(importantMoments(plain).every(({ kind }) => ["goal", "yellow_card", "red_card"].includes(kind))).toBe(true);
  });
});

describe("klavye kısayolları (GÖR-29)", () => {
  const page = { tagName: "BODY" };

  it("boşluk oynatır/durdurur; ← → 5 sn; N sonraki önemli an; F tam ekran", () => {
    expect(keyCommand({ key: " ", target: page })).toBe("toggle");
    expect(keyCommand({ key: "ArrowLeft", target: page })).toBe("back");
    expect(keyCommand({ key: "ArrowRight", target: page })).toBe("forward");
    expect(keyCommand({ key: "n", target: page })).toBe("next");
    expect(keyCommand({ key: "F", target: page })).toBe("fullscreen");
    expect(keyCommand({ key: "x", target: page })).toBeNull();
  });

  it("bir giriş alanı odaktayken kısayollar çalışmaz", () => {
    for (const tagName of ["INPUT", "TEXTAREA", "SELECT", "input"]) {
      for (const key of [" ", "ArrowLeft", "ArrowRight", "n", "f"]) {
        expect(keyCommand({ key, target: { tagName } })).toBeNull();
      }
    }
    expect(keyCommand({ key: " ", target: { tagName: "DIV", isContentEditable: true } })).toBeNull();
  });

  it("düğme odaktayken boşluk ve oklar tarayıcıya bırakılır (iki kez tetiklenmez); Ctrl/Cmd ile çalışmaz", () => {
    expect(keyCommand({ key: " ", target: { tagName: "BUTTON" } })).toBeNull();
    expect(keyCommand({ key: "ArrowRight", target: { tagName: "SUMMARY" } })).toBeNull();
    expect(keyCommand({ key: "n", target: { tagName: "BUTTON" } })).toBe("next");
    expect(keyCommand({ key: "f", target: page, ctrlKey: true })).toBeNull();
    expect(keyCommand({ key: " ", target: page, repeat: true })).toBeNull();
  });
});
