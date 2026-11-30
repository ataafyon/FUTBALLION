import { describe, expect, it } from "vitest";
import type { Mesh } from "three";
import { kitColors } from "@futballion/kits";
import { DEMO_SCRIPT } from "@futballion/match-script";
import { sharedAttachmentGeometry } from "./attachments";
import { characterConfigFor, DEFAULT_KIT, type CharacterRole } from "./config";
import { REGION } from "./dims";
import { characterGeometry, colorsFor, createCharacter, printFor } from "./factory";
import {
  crestPixels, DEFAULT_KIT_DESIGN, hexToRgb, KIT_PATTERNS, numberPixels, PATTERN_SIZE, patternPixels, PRINT_SIZE, roleEquipment,
} from "./kit";
import { matchPlayerActors } from "./match-actors";
import { printPixels, regionPalette } from "./materials";

const THEME = { charcoal: "#0e0f14", silver: "#c9d1d9", lime: "#a6ff4d" };
const pixel = (data: Uint8Array, size: number, x: number, y: number) => [...data.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)];

describe("Desen dokuları", () => {
  it.each(KIT_PATTERNS)("%s: aynı girdi aynı pikselleri üretir", (pattern) => {
    const design = { pattern, primary: "#1f7a4e", secondary: "#0e0f14", seed: 5 };
    const a = patternPixels(design);
    expect(a).toHaveLength(PATTERN_SIZE * PATTERN_SIZE * 4);
    expect(patternPixels(design)).toEqual(a);
  });

  it("desenler birbirinden farklı; düz desen tek renk", () => {
    const outputs = KIT_PATTERNS.map((pattern) => patternPixels({ pattern, primary: "#1f7a4e", secondary: "#0e0f14", seed: 5 }).join(","));
    expect(new Set(outputs).size).toBe(KIT_PATTERNS.length);
    const solid = patternPixels({ pattern: "solid", primary: "#1f7a4e", secondary: "#0e0f14" });
    expect(pixel(solid, PATTERN_SIZE, 10, 50)).toEqual([...hexToRgb("#1f7a4e"), 255]);
  });

  it("dikey çizgide iki renk sırayla, yarım-yarımda sol ve sağ farklı", () => {
    const v = patternPixels({ pattern: "vertical", primary: "#ffffff", secondary: "#000000" });
    expect(pixel(v, PATTERN_SIZE, 1, 1)).toEqual([255, 255, 255, 255]);
    expect(pixel(v, PATTERN_SIZE, 9, 1)).toEqual([0, 0, 0, 255]);
    const h = patternPixels({ pattern: "halves", primary: "#ffffff", secondary: "#000000" });
    expect(pixel(h, PATTERN_SIZE, 2, 30)).not.toEqual(pixel(h, PATTERN_SIZE, 60, 30));
  });

  it("özel doku tohuma bağlı", () => {
    const a = patternPixels({ pattern: "custom", primary: "#ffffff", secondary: "#000000", seed: 1 });
    const b = patternPixels({ pattern: "custom", primary: "#ffffff", secondary: "#000000", seed: 2 });
    expect(a).not.toEqual(b);
  });

  it("varsayılan forma yeşil-siyah dikey çizgili", () => {
    expect(DEFAULT_KIT_DESIGN).toMatchObject({ pattern: "vertical", primary: "#1f7a4e", secondary: "#0e0f14" });
    expect(DEFAULT_KIT.pattern).toBe("vertical");
  });
});

describe("Numara ve arma", () => {
  it("numara dokusu belirlenimli; farklı numara farklı doku; numara yoksa boş", () => {
    expect(numberPixels(7, "#ffffff")).toEqual(numberPixels(7, "#ffffff"));
    expect(numberPixels(7, "#ffffff")).not.toEqual(numberPixels(17, "#ffffff"));
    expect(numberPixels(undefined, "#ffffff").every((v) => v === 0)).toBe(true);
    const ink = numberPixels(10, "#ff0000");
    let painted = 0;
    for (let i = 3; i < ink.length; i += 4) if (ink[i] === 255) painted++;
    expect(painted).toBeGreaterThan(50);
  });

  it("ön, arka ve şort numarası aynı oyuncu numarasından çizilir (tek baskı dokusu)", () => {
    const config = characterConfigFor({ id: "x", number: 23, kit: { ...DEFAULT_KIT, numberColor: "#ffffff" } });
    const print = printFor(config)!;
    expect(print.number).toBe(23);
    const sheet = printPixels(print.number, print.numberColor, print.crest);
    // Sol yarı (gölgelendirici ön, arka ve şortta buradan okur) tam olarak numara dokusudur.
    const digits = numberPixels(23, "#ffffff");
    for (let y = 0; y < PRINT_SIZE; y++) {
      expect([...sheet.subarray(y * PRINT_SIZE * 2 * 4, (y * PRINT_SIZE * 2 + PRINT_SIZE) * 4)])
        .toEqual([...digits.subarray(y * PRINT_SIZE * 4, (y + 1) * PRINT_SIZE * 4)]);
    }
  });

  it("arma rozeti belirlenimli ve iki renkli", () => {
    const crest = crestPixels("#ff0000", "#0000ff");
    expect(crestPixels("#ff0000", "#0000ff")).toEqual(crest);
    const colors = new Set<string>();
    for (let i = 0; i < crest.length; i += 4) if (crest[i + 3] === 255) colors.add(`${crest[i]},${crest[i + 1]},${crest[i + 2]}`);
    expect(colors).toEqual(new Set(["255,0,0", "0,0,255"]));
  });
});

describe("Roller ve ekipman", () => {
  const cases: [CharacterRole, string[], string[]][] = [
    ["player", ["shirt", "shorts", "socks", "boots"], ["gloves", "armband"]],
    ["goalkeeper", ["gloves"], ["armband"]],
    ["captain", ["armband"], ["gloves"]],
    ["referee", ["whistle", "cards"], ["flag"]],
    ["assistantReferee", ["flag"], ["whistle"]],
    ["coach", ["longSleeves", "trousers", "tracksuitTop"], ["shorts", "shirt"]],
    ["substitute", ["bib"], []],
    ["training", ["trainingShirt"], ["shirt"]],
  ];
  it.each(cases)("%s ekipmanı doğru", (role, has, hasNot) => {
    const gear = roleEquipment(role);
    for (const item of has) expect(gear).toContain(item);
    for (const item of hasNot) expect(gear).not.toContain(item);
  });

  it("eşofmanda kol ve bacak bölgeleri kıyafet rengi; kalecide eldiven", () => {
    const coach = regionPalette(colorsFor(characterConfigFor({ id: "c", role: "coach" }), THEME));
    expect(coach.color[REGION.arm]!.equals(coach.color[REGION.torso]!)).toBe(true);
    expect(coach.color[REGION.leg]!.equals(coach.color[REGION.shorts]!)).toBe(true);
    const gk = regionPalette(colorsFor(characterConfigFor({ id: "g", role: "goalkeeper" }), THEME));
    expect(`#${gk.color[REGION.hand]!.getHexString()}`).toBe(THEME.silver);
    const player = regionPalette(colorsFor(characterConfigFor({ id: "p" }), THEME));
    expect(player.color[REGION.hand]!.equals(player.color[REGION.head]!)).toBe(true);
  });

  it("bağlantı parçaları doğru kemiklere takılır ve geometri ortaktır", () => {
    const ref = createCharacter(characterConfigFor({ id: "r", role: "referee" }), 2, colorsFor(characterConfigFor({ id: "r", role: "referee" }), THEME));
    expect(ref.bones.hand_r.children.some((c) => c.name === "ekipman-whistle")).toBe(true);
    expect(ref.bones.hand_l.children.some((c) => c.name === "ekipman-cards")).toBe(true);
    const cap1 = createCharacter(characterConfigFor({ id: "k1", role: "captain" }), 2, colorsFor(characterConfigFor({ id: "k1", role: "captain" }), THEME));
    const cap2 = createCharacter(characterConfigFor({ id: "k2", role: "captain" }), 2, colorsFor(characterConfigFor({ id: "k2", role: "captain" }), THEME));
    const band = (c: typeof cap1) => c.bones.upperarm_l.children.find((x) => x.name === "ekipman-armband")!.children[0] as Mesh;
    expect(band(cap1).geometry).toBe(band(cap2).geometry);
    expect(band(cap1).geometry).toBe(sharedAttachmentGeometry("armband"));
  });

  it("numara ve arma yalnızca oyuncu, kaleci ve kaptanda basılır", () => {
    expect(printFor(characterConfigFor({ id: "a", number: 4 }))).toBeDefined();
    expect(printFor(characterConfigFor({ id: "a", number: 4, role: "referee" }))).toBeUndefined();
    expect(printFor(characterConfigFor({ id: "a", number: 4, role: "substitute" }))).toBeUndefined();
  });

  it("kıyafet ayrı kabuk değil: her rol aynı gövde ağını ve aynı deri ağırlıklarını kullanır", () => {
    const base = characterGeometry(1);
    for (const role of ["player", "goalkeeper", "coach", "referee", "substitute", "training"] as const) {
      const config = characterConfigFor({ id: role, role });
      const { mesh } = createCharacter(config, 1, colorsFor(config, THEME));
      expect(mesh.geometry).toBe(base);
      expect(mesh.geometry.getAttribute("skinWeight")).toBe(base.getAttribute("skinWeight"));
      expect(mesh.geometry.getAttribute("skinIndex")).toBe(base.getAttribute("skinIndex"));
    }
  });
});

describe("Maç karakterleri", () => {
  const kits = kitColors(DEMO_SCRIPT.home, DEMO_SCRIPT.away);
  const actors = matchPlayerActors(DEMO_SCRIPT, kits);

  it("her takımda bir kaptan: ilk 11'in ilk saha oyuncusu", () => {
    for (const side of ["home", "away"] as const) {
      const first = DEMO_SCRIPT.players.find((p) => p.side === side && p.role !== "GK")!;
      const captains = actors.filter((a) => a.characterRole === "captain" && DEMO_SCRIPT.players.find((p) => p.id === a.id)?.side === side);
      expect(captains.map((c) => c.id)).toEqual([first.id]);
    }
  });

  it("kaleciler ayrı renk; numara rengi kits kuralından; maç verisinde desen yoksa düz forma", () => {
    const gk = actors.find((a) => a.characterRole === "goalkeeper")!;
    expect([kits.homeGoalkeeper.color, kits.awayGoalkeeper.color]).toContain(gk.color);
    expect(actors).toHaveLength(DEMO_SCRIPT.players.length);
    const home = actors.find((a) => a.characterRole === "player" && a.color === kits.home.color)!;
    expect(home.kit?.numberColor).toBe(kits.home.numberColor);
    expect(home.kit?.pattern).toBe("solid");
  });
});

describe("Ortak atlas malzemesinde baskı (K-4 ile uyum)", () => {
  it("baskı atlası her karakter için bir satır: desen | numara | arma; baskısız satır boş", async () => {
    const { printAtlasPixels, createPaletteAtlas } = await import("./palette-atlas");
    const { PRINT_TILE_WIDTH, printTilePixels } = await import("./materials");
    const player = printFor(characterConfigFor({ id: "p", number: 8, kit: { ...DEFAULT_KIT, numberColor: "#ffffff" } }))!;
    const pixels = printAtlasPixels([player, undefined]);
    const row = PRINT_TILE_WIDTH * PRINT_SIZE * 4;
    expect(pixels).toHaveLength(row * 2);
    expect([...pixels.subarray(0, row)]).toEqual([...printTilePixels(player)]);
    expect(pixels.subarray(row).every((v) => v === 0)).toBe(true);
    // Bütün karakterler tek malzeme ve tek program paylaşır.
    const { material, atlas, printAtlas } = createPaletteAtlas(
      [colorsFor(characterConfigFor({ id: "p" }), THEME), colorsFor(characterConfigFor({ id: "r", role: "referee" }), THEME)],
      [player, undefined],
    );
    expect(material.customProgramCacheKey()).toBe("futballion-character-atlas-k2");
    expect(printAtlas.image.height).toBe(PRINT_SIZE * 2);
    // Bayrak sütunu: 1. satırda desen yok (düz değilse 1) ve baskı var; 2. satırda ikisi de yok.
    const data = atlas.image.data as Float32Array;
    const width = atlas.image.width;
    expect([data[(0 * width + width - 1) * 4 + 1], data[(1 * width + width - 1) * 4 + 1]]).toEqual([1, 0]);
    expect(data[(0 * width + width - 1) * 4]).toBe(1); // varsayılan forma dikey çizgili
  });
});
