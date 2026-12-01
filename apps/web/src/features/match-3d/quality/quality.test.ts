import { describe, expect, it } from "vitest";
import { getQualityProfile, parseQualityPreference, recordFrame, resetFpsWindow } from "./quality";

function sample(
  state: ReturnType<typeof resetFpsWindow>,
  startedAt: number,
  count: number,
  interval: number,
) {
  for (let frame = 1; frame <= count; frame++) {
    state = recordFrame(state, startedAt + frame * interval);
  }
  return state;
}

describe("otomatik görüntü kalitesi", () => {
  it("40 FPS altındaki iki saniyenin sonunda kaliteyi düşürür", () => {
    const start = recordFrame(resetFpsWindow(), 0);
    const before = sample(start, 0, 49, 40);
    expect(before.quality).toBe("high");
    expect(recordFrame(before, 2000).quality).toBe("low");
  });

  it("55 FPS üzerindeki iki saniyenin sonunda kaliteyi yükseltir", () => {
    const start = recordFrame(resetFpsWindow("low"), 0);
    const before = sample(start, 0, 124, 16);
    expect(before.quality).toBe("low");
    expect(recordFrame(before, 2000).quality).toBe("high");
  });

  it("40 ve 55 FPS eşiklerinin tam üzerinde mevcut kaliteyi korur", () => {
    const high = recordFrame(resetFpsWindow(), 0);
    const low = recordFrame(resetFpsWindow("low"), 0);
    expect(sample(high, 0, 100, 25).quality).toBe("high");
    let exact = low;
    for (let frame = 1; frame <= 165; frame++) {
      exact = recordFrame(exact, (frame * 1000) / 55);
    }
    expect(exact.quality).toBe("low");
  });

  it("eşik dışındaki ölçüm aralığından sonra süreyi baştan sayar", () => {
    const start = recordFrame(resetFpsWindow(), 0);
    const slow = sample(start, 0, 39, 40);
    const recovery = sample(slow, 1560, 16, 16);
    expect(sample(recovery, 1816, 13, 40).quality).toBe("high");
  });

  it("görünürlük değişiminde kaliteyi korur ve geçen süreyi ölçüme katmaz", () => {
    const start = recordFrame(resetFpsWindow("low"), 0);
    const before = sample(start, 0, 120, 16);
    const resumed = recordFrame(resetFpsWindow(before.quality), 60_000);
    expect(sample(resumed, 60_000, 16, 16).quality).toBe("low");
  });
});

describe("görüntü ayarları", () => {
  it("manuel seçimi uygular ve otomatik seçimde ölçülen kaliteyi kullanır", () => {
    const high = { mode: "3d", pixelRatio: 1.5, shadows: true, textureSize: 2048, crowdRatio: 1, crowdLod: 44, animatedAds: true, particles: true };
    const low = { mode: "3d", pixelRatio: 1, shadows: false, textureSize: 2048, crowdRatio: 0.45, crowdLod: 0, animatedAds: false, particles: false };
    const medium = { ...low, pixelRatio: 1.25, crowdRatio: 0.7, crowdLod: 24 };
    const ultra = { ...high, pixelRatio: 2, textureSize: 4096, crowdRatio: 1, crowdLod: 60 };
    expect(getQualityProfile("auto", "high")).toEqual(high);
    expect(getQualityProfile("auto", "low")).toEqual(low);
    expect(getQualityProfile("high", "low")).toEqual(high);
    expect(getQualityProfile("medium", "high")).toEqual(medium);
    expect(getQualityProfile("ultra", "low")).toEqual(ultra);
    expect(getQualityProfile("low", "high")).toEqual(low);
    expect(getQualityProfile("2d", "high")).toEqual({ mode: "2d" });
  });

  it("kayıtlı seçimleri okur ve geçersiz değerleri otomatik seçime döndürür", () => {
    for (const preference of ["auto", "high", "ultra", "low", "medium", "2d"]) {
      expect(parseQualityPreference(preference)).toBe(preference);
    }
    expect(parseQualityPreference(null)).toBe("auto");
    expect(parseQualityPreference("bilinmeyen")).toBe("auto");
  });
});
