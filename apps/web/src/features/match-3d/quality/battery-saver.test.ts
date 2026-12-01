import { describe, expect, it } from "vitest";
import { batterySaverActive, createFrameLimiter, parseBatterySaverChoice, SAVER_FPS } from "./battery-saver";

function framesPerSecond(hz: number, fps: number) {
  const allow = createFrameLimiter(fps);
  let drawn = 0;
  for (let i = 0; i < hz * 10; i++) if (allow(i * (1000 / hz))) drawn++;
  return drawn / 10;
}

describe("createFrameLimiter", () => {
  it.each([60, 120, 144])(`pil tasarrufunda %i Hz ekran ${SAVER_FPS} fps'e iner`, (hz) => {
    expect(framesPerSecond(hz, SAVER_FPS)).toBeCloseTo(SAVER_FPS, 0);
  });

  it("ekran zaten yavaşsa kare atlamaz", () => {
    expect(framesPerSecond(24, SAVER_FPS)).toBe(24);
  });

  it("uzun duraklamadan sonra kare yağmuru olmaz", () => {
    const allow = createFrameLimiter(SAVER_FPS);
    allow(0);
    expect(allow(5000)).toBe(true);
    expect(allow(5000 + 16)).toBe(false);
  });
});

describe("batterySaverActive", () => {
  it("otomatikte pil %20 ve altı, şarjda değilken açılır", () => {
    expect(batterySaverActive("auto", { level: 0.15, charging: false })).toBe(true);
    expect(batterySaverActive("auto", { level: 0.15, charging: true })).toBe(false);
    expect(batterySaverActive("auto", { level: 0.8, charging: false })).toBe(false);
    expect(batterySaverActive("auto", null)).toBe(false);
  });

  it("kullanıcı seçimi önceliklidir", () => {
    expect(batterySaverActive("on", null)).toBe(true);
    expect(batterySaverActive("off", { level: 0.05, charging: false })).toBe(false);
    expect(parseBatterySaverChoice("x")).toBe("auto");
  });
});
