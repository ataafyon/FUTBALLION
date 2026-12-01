export type RenderQuality = "low" | "medium" | "high" | "ultra";
export type QualityPreference = "auto" | RenderQuality | "2d";
type AutomaticQuality = "high" | "low";

export const stadiumQuality = {
  low: { pixelRatio: 1, shadows: false, textureSize: 2048, crowdRatio: 0.45, crowdLod: 0, animatedAds: false, particles: false },
  medium: { pixelRatio: 1.25, shadows: false, textureSize: 2048, crowdRatio: 0.7, crowdLod: 24, animatedAds: false, particles: false },
  high: { pixelRatio: 1.5, shadows: true, textureSize: 2048, crowdRatio: 1, crowdLod: 44, animatedAds: true, particles: true },
  ultra: { pixelRatio: 2, shadows: true, textureSize: 4096, crowdRatio: 1, crowdLod: 60, animatedAds: true, particles: true },
} as const;

const profiles = {
  low: { mode: "3d", ...stadiumQuality.low },
  medium: { mode: "3d", ...stadiumQuality.medium },
  high: { mode: "3d", ...stadiumQuality.high },
  ultra: { mode: "3d", ...stadiumQuality.ultra },
  "2d": { mode: "2d" },
} as const;

export type QualityProfile = (typeof profiles)[keyof typeof profiles];

export function parseQualityPreference(value: string | null): QualityPreference {
  return value === "medium" || value === "high" || value === "ultra" || value === "low" || value === "2d" ? value : "auto";
}

export function getQualityProfile(
  preference: QualityPreference,
  automaticQuality: AutomaticQuality,
): QualityProfile {
  return profiles[preference === "auto" ? automaticQuality : preference];
}

interface FpsWindow {
  startedAt: number;
  frames: number;
  qualifyingMs: number;
}

export interface AutoQualityState {
  quality: AutomaticQuality;
  window: FpsWindow | null;
}

export function resetFpsWindow(quality: AutomaticQuality = "high"): AutoQualityState {
  return { quality, window: null };
}

export function recordFrame(state: AutoQualityState, timestamp: number): AutoQualityState {
  const { quality, window } = state;
  if (!window || timestamp < window.startedAt) {
    return { quality, window: { startedAt: timestamp, frames: 0, qualifyingMs: 0 } };
  }

  const elapsedMs = timestamp - window.startedAt;
  const frames = window.frames + 1;
  const canSwitch = window.qualifyingMs + elapsedMs >= 2000;
  if (elapsedMs < 250 && !canSwitch) {
    return { quality, window: { ...window, frames } };
  }

  // Kısa ölçüm aralıkları tek bir yavaş karenin etkisini azaltır.
  const fps = Math.round((frames * 1_000_000) / elapsedMs) / 1000;
  const qualifies = quality === "high" ? fps < 40 : fps > 55;
  const qualifyingMs = qualifies ? window.qualifyingMs + elapsedMs : 0;
  if (qualifyingMs >= 2000) {
    return resetFpsWindow(quality === "high" ? "low" : "high");
  }
  if (elapsedMs < 250) {
    return { quality, window: { ...window, frames } };
  }

  return { quality, window: { startedAt: timestamp, frames: 0, qualifyingMs } };
}
