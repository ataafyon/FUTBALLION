// GEL-13 (#316): 3D çökünce ne yapılacağı ve ilk 20 saniyenin performans izi (saf, testli).
import type { ClientErrorKind } from "../../../lib/error-report";
import type { QualityPreference } from "../../match-3d/quality/quality";

export const RENDER_FAILURE_MESSAGE = "3D durdu, 2D'ye geçildi.";

/** 3D sahne çöktüğünde ya da WebGL bağlamı kaybolduğunda: kalite "2d" olur, kullanıcıya mesaj gösterilir. */
export function applyRenderFailure(
  state: { preference: QualityPreference; message: string | null },
  kind: Extract<ClientErrorKind, "react" | "webglcontextlost">,
): { preference: QualityPreference; message: string | null; report: boolean } {
  // Zaten 2D'deyse ikinci kez raporlama ve mesaj yok.
  if (state.preference === "2d" && state.message) return { ...state, report: false };
  return { preference: "2d", message: RENDER_FAILURE_MESSAGE, report: kind === "react" || kind === "webglcontextlost" };
}

export const PERF_TRACE_MS = 20_000;
export const PERF_TRACE_KEY = "futballion.perf-trace";

/** Performans izi açık mı? Varsayılan açık; kullanıcı "Yayın ayarları"ndan kapatabilir. */
export function perfTraceEnabled(stored: string | null): boolean {
  return stored !== "off";
}

/**
 * İlk 20 sn'nin ortalama FPS'i ve kalite kademesi düşüşleri. Maç başına en çok bir sonuç döner
 * (sonuç döndükten sonra hep null).
 */
export function createPerfTrace(durationMs = PERF_TRACE_MS) {
  let elapsed = 0;
  let frames = 0;
  let startStage: number | null = null;
  let done = false;
  return (deltaMs: number, stage: number): { fps: number; qualityDrops: number } | null => {
    if (done || !Number.isFinite(deltaMs) || deltaMs <= 0) return null;
    // Sekme arkadayken gelen dev aralıklar ortalamayı bozmasın.
    if (deltaMs > 1000) return null;
    startStage ??= stage;
    elapsed += deltaMs;
    frames++;
    if (elapsed < durationMs) return null;
    done = true;
    return { fps: (frames * 1000) / elapsed, qualityDrops: Math.max(0, stage - startStage) };
  };
}
