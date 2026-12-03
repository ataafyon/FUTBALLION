import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { COMMENTARY_CLIPS, commentaryCue, pickClip, planCommentary } from "./commentary";

const clips = ["goal-1.opus", "goal-2.opus", "goal-3.opus", "goal-4.opus"];
const goal = { id: "a17", kind: "goal" as const, commentary: "GOOOL! Efe!" };

describe("pickClip", () => {
  it("aynı seed ve eylem için hep aynı dosya", () => {
    expect(pickClip(clips, "mac-1", "a17")).toBe(pickClip(clips, "mac-1", "a17"));
    const picks = new Set(Array.from({ length: 30 }, (_, i) => pickClip(clips, "mac-1", `a${i}`)));
    expect(picks.size).toBeGreaterThan(1);
  });

  it("aynı tür art arda iki kez aynı dosyayı çalmaz", () => {
    let previous: string | undefined;
    for (let i = 0; i < 50; i++) {
      const next = pickClip(clips, "mac-2", `a${i}`, previous);
      expect(next).not.toBe(previous);
      previous = next;
    }
  });
});

describe("planCommentary", () => {
  it("ses kapalıyken hiçbir dosya istenmez (ne kesit ne konuşma)", () => {
    expect(planCommentary({ audible: false, action: goal, seed: "m", previous: {}, clips: { goal: clips } })).toBeNull();
  });

  it("kesit varsa dosya; yoksa ya da yüklenemediyse konuşma sentezi", () => {
    expect(planCommentary({ audible: true, action: goal, seed: "m", previous: {}, clips: { goal: clips } }))
      .toMatchObject({ type: "clip", url: expect.stringMatching(/^\/audio\/commentary\/goal-\d\.opus$/) });
    expect(planCommentary({ audible: true, action: goal, seed: "m", previous: {}, clips: {} }))
      .toEqual({ type: "speech", text: "GOOOL! Efe!" });
    expect(planCommentary({ audible: true, action: goal, seed: "m", previous: {}, clips: { goal: clips }, clipsFailed: true }))
      .toEqual({ type: "speech", text: "GOOOL! Efe!" });
  });

  it("kafa vuruşu şut kesitini, kaçan penaltı 'dışarı' kesitini kullanır", () => {
    expect(commentaryCue("header")).toBe("shot");
    expect(commentaryCue("penalty_missed")).toBe("miss");
    expect(commentaryCue("pass")).toBeUndefined();
  });
});

describe("ses dosyaları", () => {
  const root = fileURLToPath(new URL("../../../../public/audio", import.meta.url));
  const files = (dir: string): string[] => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]);

  it("toplam boyut ≤ 2 MB", () => {
    const total = files(root).reduce((sum, file) => sum + statSync(file).size, 0);
    expect(total).toBeLessThanOrEqual(2 * 1024 * 1024);
  });

  it("listedeki her kesit dosyası gerçekten var ve sıkıştırılmış (opus/mp3)", () => {
    const present = new Set(files(join(root, "commentary")).map((file) => file.split(/[\\/]/).at(-1)));
    for (const name of Object.values(COMMENTARY_CLIPS).flat()) {
      expect(name).toMatch(/\.(opus|mp3)$/);
      expect(present.has(name)).toBe(true);
    }
  });
});
