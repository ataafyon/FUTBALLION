import { expect, it } from "vitest";
import { createFrameQuality, sampleFrame } from "../../live-match/lib/frame-quality";
import { pitchAnisotropy, pitchPixelRatio } from "./render-quality";

it("masaüstünde cihaz oranını kullanır ve üst sınırı kaliteye göre ayarlar", () => {
  expect(pitchPixelRatio(3, false, false)).toBe(2);
  expect(pitchPixelRatio(1.25, false, false)).toBe(1.25);
  expect(pitchPixelRatio(3, false, true)).toBe(1);
});

it("telefonda yavaş karelerin ardından çözünürlüğü iki adımda indirir", () => {
  const timing = createFrameQuality();
  expect(pitchPixelRatio(3, true, true, timing.stage)).toBe(1.5);
  for (let i = 0; i < 60; i++) sampleFrame(timing, 50);
  expect(pitchPixelRatio(3, true, true, timing.stage)).toBe(1.25);
  for (let i = 0; i < 60; i++) sampleFrame(timing, 50);
  expect(pitchPixelRatio(3, true, true, timing.stage)).toBe(1);
  expect(pitchPixelRatio(1, true, false)).toBe(1);
});

it("yüksek kalitede en yüksek anizotropiyi ve destek yoksa bir örneği seçer", () => {
  expect(pitchAnisotropy(16, false)).toBe(16);
  expect(pitchAnisotropy(16, true)).toBe(4);
  expect(pitchAnisotropy(2, true)).toBe(2);
  expect(pitchAnisotropy(0, false)).toBe(1);
});
