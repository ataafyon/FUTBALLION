export type QualityPreference = "auto" | "high" | "ultra" | "low" | "2d";
type AutomaticQuality = "high" | "low";

const high = { mode: "3d", shadows: true, crowdRatio: 1, resolutionRatio: 1 } as const;
const profiles = {
  high,
  ultra: high,
  low: { mode: "3d", shadows: false, crowdRatio: 0.5, resolutionRatio: 0.75 },
  "2d": { mode: "2d" },
} as const;

export type QualityProfile = (typeof profiles)[keyof typeof profiles];

export function parseQualityPreference(value: string | null): QualityPreference {
  return value === "high" || value === "ultra" || value === "low" || value === "2d" ? value : "auto";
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
