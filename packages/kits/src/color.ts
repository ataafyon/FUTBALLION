type Channels = readonly [number, number, number];

function linearRgb(hex: string): Channels {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    throw new RangeError("Renk #rrggbb biçiminde olmalı.");
  }

  function channel(start: number): number {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }

  return [channel(1), channel(3), channel(5)];
}

function lab(hex: string): Channels {
  const [r, g, b] = linearRgb(hex);
  // sRGB → XYZ, D65 beyaz noktasına göre normalleştirilmiş.
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const delta = 6 / 29;
  const transform = (value: number) =>
    value > delta ** 3 ? Math.cbrt(value) : value / (3 * delta ** 2) + 4 / 29;
  const fx = transform(x);
  const fy = transform(y);
  const fz = transform(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** İki #rrggbb renginin CIELAB ΔE76 farkı. */
export function colorDifference(first: string, second: string): number {
  const [l1, a1, b1] = lab(first);
  const [l2, a2, b2] = lab(second);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

export const WHITE = "#ffffff";
export const BLACK = "#000000";

export function numberColor(shirtColor: string): typeof BLACK | typeof WHITE {
  const [r, g, b] = linearRgb(shirtColor);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const blackContrast = (luminance + 0.05) / 0.05;
  const whiteContrast = 1.05 / (luminance + 0.05);
  return blackContrast >= whiteContrast ? BLACK : WHITE;
}
