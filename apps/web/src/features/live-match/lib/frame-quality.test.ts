import { describe, expect, it } from "vitest";
import { createFrameQuality, sampleFrame } from "./frame-quality";

describe("otomatik görüntü kalitesi", () => {
  it("üç saniye düşük FPS sonrası önce gölgeyi sonra çözünürlüğü düşürür", () => {
    const state = createFrameQuality();
    for (let i = 0; i < 119; i++) sampleFrame(state, 25);
    expect(state.stage).toBe(0);
    sampleFrame(state, 25);
    expect(state.stage).toBe(1);
    for (let i = 0; i < 119; i++) sampleFrame(state, 25);
    expect(state.stage).toBe(1);
    sampleFrame(state, 25);
    expect(state.stage).toBe(2);
  });

  it("45 FPS eşiğinin üstüne çıkınca düşük FPS süresini sıfırlar", () => {
    const state = createFrameQuality();
    for (let i = 0; i < 110; i++) sampleFrame(state, 25);
    for (let i = 0; i < 16; i++) sampleFrame(state, 16);
    expect(state.fps).toBeGreaterThan(45);
    expect(state.slow).toBe(0);
    for (let i = 0; i < 110; i++) sampleFrame(state, 25);
    expect(state.stage).toBe(0);
  });
});
