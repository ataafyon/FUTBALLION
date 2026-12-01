import { describe, expect, it } from "vitest";
import { applyRenderFailure, createPerfTrace, perfTraceEnabled, RENDER_FAILURE_MESSAGE } from "./render-failure";

describe("applyRenderFailure", () => {
  it("WebGL bağlam kaybında kalite tercihi 2d'ye geçer ve kullanıcı mesajı görünür", () => {
    const next = applyRenderFailure({ preference: "auto", message: null }, "webglcontextlost");
    expect(next).toEqual({ preference: "2d", message: RENDER_FAILURE_MESSAGE, report: true });
    expect(RENDER_FAILURE_MESSAGE).toBe("3D durdu, 2D'ye geçildi.");
  });

  it("3D sahne çökünce (React hata sınırı) de 2D'ye geçer", () => {
    expect(applyRenderFailure({ preference: "high", message: null }, "react")).toMatchObject({ preference: "2d", report: true });
  });

  it("zaten düşmüşse ikinci kez raporlamaz", () => {
    const once = applyRenderFailure({ preference: "auto", message: null }, "webglcontextlost");
    expect(applyRenderFailure(once, "react").report).toBe(false);
  });
});

describe("createPerfTrace", () => {
  it("20 sn sonra ortalama FPS ve kalite düşüşü; maç başına bir kez", () => {
    const trace = createPerfTrace(1000);
    let result = null;
    for (let i = 0; i < 40 && !result; i++) result = trace(25, i < 20 ? 0 : 1);
    expect(result).toEqual({ fps: 40, qualityDrops: 1 });
    expect(trace(25, 2)).toBeNull();
  });

  it("sekme arkadayken gelen dev aralıkları yok sayar", () => {
    const trace = createPerfTrace(100);
    expect(trace(5000, 0)).toBeNull();
    let result = null;
    for (let i = 0; i < 10 && !result; i++) result = trace(20, 0);
    expect(result?.fps).toBe(50);
  });

  it("izin ayarı: varsayılan açık, 'off' kapalı", () => {
    expect(perfTraceEnabled(null)).toBe(true);
    expect(perfTraceEnabled("off")).toBe(false);
  });
});
