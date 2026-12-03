import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
import { DEMO_SCRIPT, actionAt } from "@futballion/match-script";
import { describe, expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../../demo-match/sample-teams";
import { prepareMatchScript } from "../../live-match-data/script";
import {
  DEFAULT_LABEL_MODE, LABEL_HEIGHT, LABEL_ROW, LABEL_WIDTH, importantLabels, labelHeights, labelText, nearestHolder, parseLabelMode, placeLabel, selectLabels,
} from "./labels";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

function scriptFor(seed: number) {
  const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
  const players = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((p, i) => ({
    id: p.id, club_id: team.id, last_name: p.name, shirt_number: i + 1, position: p.position,
  })));
  return prepareMatchScript(`m${seed}`, seed, result, { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away }, players).script;
}

/** 3D sahneyle aynı seçim: o anki eylem (süresi içindeyse) ve top sahibi. */
function labelsAt(script: ReturnType<typeof scriptFor>, position: number, mode = DEFAULT_LABEL_MODE) {
  const action = actionAt(script, position);
  const motion = positionsAt(script, position);
  const active = action && position < action.t + action.duration ? action : undefined;
  return { ids: selectLabels(script, active, nearestHolder(motion.ball, motion.players), mode), active };
}

describe("oyuncu etiketleri (GÖR-24)", () => {
  it("\"Top sahibi\" modunda her an en çok 2 oyuncu: aktör ve top sahibi (8 seed, 250 ms adımlar)", () => {
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      const ids = new Set(script.players.map(({ id }) => id));
      for (let position = 0; position < script.durationMs; position += 250) {
        const { ids: shown, active } = labelsAt(script, position);
        expect(shown.length).toBeLessThanOrEqual(2);
        for (const id of shown) expect(ids.has(id)).toBe(true);
        if (active?.actor && !importantLabels(script, active)) expect(shown).toContain(active.actor);
      }
    }
  }, 60_000);

  it("önemli anlarda şutçu ve kaleciyi içerir; kurtarışta kaleci, kartta kartı gören görünür", () => {
    let shots = 0;
    for (const seed of SEEDS) {
      const script = scriptFor(seed);
      for (const action of script.actions) {
        const shown = selectLabels(script, action, undefined, "holder");
        if (action.kind === "shot" || action.kind === "header" || action.kind === "goal") {
          const keeper = script.players.find(({ role, side }) => role === "GK" && side !== action.side)!;
          expect(shown).toEqual([action.actor, keeper.id]);
          shots++;
        }
        if (action.kind === "save") expect(shown).toContain(action.actor);
        if (action.kind === "yellow_card" || action.kind === "red_card") expect(shown).toEqual([action.actor]);
      }
    }
    expect(shots).toBeGreaterThan(10);
  });

  it("\"Kapalı\" hiç, \"Herkes\" bütün oyuncuları döndürür", () => {
    const script = scriptFor(2);
    const action = script.actions.find(({ kind }) => kind === "pass")!;
    expect(selectLabels(script, action, action.actor, "off")).toEqual([]);
    expect(selectLabels(script, action, action.actor, "all")).toEqual(script.players.map(({ id }) => id));
  });

  it("etiket metni script.players'ın numarası ve adından gelir", () => {
    const script = scriptFor(1);
    for (const player of script.players) expect(labelText(player)).toBe(`#${player.number} ${player.name}`);
  });

  it("ayar değeri doğrulanır; bilinmeyen değerde varsayılan \"Top sahibi\"", () => {
    expect(parseLabelMode("off")).toBe("off");
    expect(parseLabelMode("all")).toBe("all");
    expect(parseLabelMode("holder")).toBe("holder");
    expect(parseLabelMode(null)).toBe("holder");
    expect(parseLabelMode("hepsi")).toBe("holder");
  });

  it("top sahibi: yerdeki topa 1,5 m içindeki en yakın oyuncu; havadaki topta yok", () => {
    const players = { a: { x: 10, y: 10 }, b: { x: 11, y: 10 } };
    expect(nearestHolder({ x: 10.9, y: 10, z: 0 }, players)).toBe("b");
    expect(nearestHolder({ x: 30, y: 30, z: 0 }, players)).toBeUndefined();
    expect(nearestHolder({ x: 10, y: 10, z: 2 }, players)).toBeUndefined();
  });

  it("yakın oyuncuların etiketleri üst üste binmez: sıradaki bir adım yukarı alınır", () => {
    expect(labelHeights([{ x: 10, y: 10 }, { x: 40, y: 40 }])).toEqual([LABEL_HEIGHT, LABEL_HEIGHT]);
    const close = labelHeights([{ x: 10, y: 10 }, { x: 10.5, y: 10.2 }, { x: 11, y: 10 }]);
    expect(new Set(close).size).toBe(3);
    expect(close[0]).toBe(LABEL_HEIGHT);
  });
});

it("aynı noktaya düşen etiketleri ayrı ekran satırlarına yerleştirir", () => {
  const anchor = { x: 20, y: 110 };
  const viewport = { width: 320, height: 240 };
  const first = placeLabel(anchor, viewport, []);
  expect(first.x).toBe(0);
  expect(placeLabel(anchor, viewport, [first])).toEqual({ x: 0, y: first.y - LABEL_ROW });
});

it("dar ekranda aynı noktaya yığılan 22 etiketi ayırır", () => {
  const anchor = { x: 15, y: 90 };
  const viewport = { width: 320, height: 180 };
  const occupied: { x: number; y: number }[] = [];
  for (let index = 0; index < 22; index++) {
    const box = placeLabel(anchor, viewport, occupied);
    expect(occupied.every((other) =>
      Math.abs(other.x - box.x) >= LABEL_WIDTH || Math.abs(other.y - box.y) >= LABEL_ROW)).toBe(true);
    occupied.push(box);
  }
});
