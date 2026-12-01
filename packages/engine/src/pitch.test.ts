import { DEFAULT_TEAM_INSTRUCTIONS, PITCH_LANES, type Zone } from "@futballion/shared";
import { expect, it } from "vitest";
import { pitchStrength, playOpenAttack, preparePitchPlayer, slotPlayers } from "./pitch";
import type { SimulationPlayer } from "./tactics";

const defender: SimulationPlayer = { id: "stoper", name: "Stoper", position: "DF", rating: 50 };
const keeper: SimulationPlayer = { id: "kaleci", name: "Kaleci", position: "GK", rating: 50 };
const defaults = DEFAULT_TEAM_INSTRUCTIONS;
const indexOf = ({ band, lane }: Zone) => band * PITCH_LANES + lane;

it("yer sırası, rol uyumu, kondisyon ve çapraz etki bölge toplamında kullanılır", () => {
  const [left, center] = slotPlayers([keeper, { ...defender, id: "sol-bek", condition: 50 }, defender], "4-4-2").slice(1);
  expect(left).toMatchObject({ slotRole: "LB", zone: { band: 1, lane: 0 } });
  expect(left?.fit).toBeCloseTo(0.87);
  expect(center).toMatchObject({ slotRole: "CB", fit: 1, zone: { band: 1, lane: 1 } });
  const pitch = pitchStrength([left!, center!].map((player) => preparePitchPlayer(player, defaults)));

  expect(pitch.zones[indexOf({ band: 1, lane: 0 })]?.defense).toBeCloseTo(36.975 + 25);
  expect(pitch.zones[indexOf({ band: 2, lane: 2 })]?.defense).toBeCloseTo(7.395 + 25);
  expect(pitch.zones[indexOf({ band: 3, lane: 2 })]?.defense).toBeCloseTo(7.395 + 10);
  expect(pitch.zones[indexOf({ band: 4, lane: 2 })]?.defense).toBe(0);
});

it("savunma hattı beki kaydırır, hücum tarzı ileri çıkınca arkada boşluk bırakır", () => {
  const [, left] = slotPlayers([keeper, defender], "4-4-2");
  const pitch = pitchStrength([preparePitchPlayer(left!, {
    ...defaults, defensiveLine: "high", style: "attacking",
  })]);

  expect(pitch.zones[indexOf({ band: 2, lane: 0 })]?.defense).toBeCloseTo(43.5 * 0.875);
  expect(pitch.zones[indexOf({ band: 3, lane: 0 })]?.attack).toBeCloseTo(43.5);
  expect(pitch.zones[indexOf({ band: 0, lane: 0 })]?.attack).toBe(0);
});

it("uzun pas orta saha şeridini atlar ve ilk ilerleme daha risklidir", () => {
  const [, left] = slotPlayers([keeper, defender], "4-4-2");
  const pitch = pitchStrength([preparePitchPlayer(left!, { ...defaults, defensiveLine: "high" })]);
  const empty = pitchStrength([]);
  expect(playOpenAttack(pitch, empty, defaults, false, 0, () => 0.99, 0, 0)?.zone.band).toBe(3);
  expect(playOpenAttack(pitch, empty, { ...defaults, passing: "long" }, false, 0, () => 0.99, 0, 0)?.zone.band).toBe(4);

  const advanced = pitchStrength([preparePitchPlayer(left!, { ...defaults, defensiveLine: "high", style: "attacking" })]);
  expect(playOpenAttack(advanced, empty, { ...defaults, passing: "long" }, false, 0, () => 0.75, 0, 0)?.zone.band).toBe(4);
  expect(playOpenAttack(advanced, empty, defaults, false, 0, () => 0.75, 0, 0)?.zone.band).toBe(5);
});
