const SAMPLE_MS = 250;
const SLOW_MS = 3000;

export function createFrameQuality() {
  return { elapsed: 0, frames: 0, slow: 0, stage: 0, fps: 0 };
}

/** Ölçüm durumunu yerinde günceller. Kademe 1 gölgeyi, kademe 2 çözünürlüğü düşürür. */
export function sampleFrame(state: ReturnType<typeof createFrameQuality>, deltaMs: number) {
  state.elapsed += deltaMs;
  state.frames++;
  if (state.elapsed < SAMPLE_MS) return false;

  state.fps = state.frames * 1000 / state.elapsed;
  state.slow = state.fps < 45 ? state.slow + state.elapsed : 0;
  if (state.slow >= SLOW_MS) {
    state.stage = Math.min(2, state.stage + 1);
    state.slow = 0;
  }
  state.elapsed = 0;
  state.frames = 0;
  return true;
}
