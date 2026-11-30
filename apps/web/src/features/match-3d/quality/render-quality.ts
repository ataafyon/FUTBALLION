export function pitchPixelRatio(deviceRatio: number, mobile: boolean, lowQuality: boolean, stage = 0) {
  const cap = mobile ? Math.max(1, 1.5 - stage * 0.25) : lowQuality || stage >= 2 ? 1 : 2;
  return Math.min(deviceRatio, cap);
}

export function pitchAnisotropy(maximum: number, lowQuality: boolean) {
  return Math.max(1, lowQuality ? Math.min(maximum, 4) : maximum);
}
