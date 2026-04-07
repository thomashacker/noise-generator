export type RampStop = { t: number; rgb: [number, number, number]; a?: number };

export const RAMP_PRESETS: Record<string, RampStop[]> = {
  Grayscale: [
    { t: 0.0, rgb: [0, 0, 0] },
    { t: 1.0, rgb: [255, 255, 255] },
  ],
  Invert: [
    { t: 0.0, rgb: [255, 255, 255] },
    { t: 1.0, rgb: [0, 0, 0] },
  ],
  Fire: [
    { t: 0.00, rgb: [0, 0, 0] },
    { t: 0.30, rgb: [140, 0, 0] },
    { t: 0.55, rgb: [255, 60, 0] },
    { t: 0.75, rgb: [255, 190, 0] },
    { t: 1.00, rgb: [255, 255, 180] },
  ],
  Ocean: [
    { t: 0.00, rgb: [0, 0, 40] },
    { t: 0.25, rgb: [0, 40, 120] },
    { t: 0.55, rgb: [0, 130, 200] },
    { t: 0.80, rgb: [70, 200, 240] },
    { t: 1.00, rgb: [220, 245, 255] },
  ],
  Forest: [
    { t: 0.00, rgb: [8, 24, 8] },
    { t: 0.35, rgb: [18, 70, 20] },
    { t: 0.70, rgb: [55, 140, 30] },
    { t: 1.00, rgb: [185, 220, 90] },
  ],
  Plasma: [
    { t: 0.00, rgb: [13, 8, 135] },
    { t: 0.25, rgb: [126, 3, 168] },
    { t: 0.50, rgb: [204, 71, 120] },
    { t: 0.75, rgb: [248, 149, 64] },
    { t: 1.00, rgb: [240, 249, 33] },
  ],
  Terrain: [
    { t: 0.00, rgb: [0, 20, 90] },
    { t: 0.30, rgb: [0, 70, 170] },
    { t: 0.45, rgb: [45, 150, 75] },
    { t: 0.60, rgb: [90, 170, 55] },
    { t: 0.75, rgb: [155, 115, 55] },
    { t: 0.88, rgb: [115, 85, 45] },
    { t: 1.00, rgb: [255, 255, 255] },
  ],
  Neon: [
    { t: 0.00, rgb: [5, 0, 15] },
    { t: 0.25, rgb: [70, 0, 150] },
    { t: 0.55, rgb: [210, 0, 190] },
    { t: 0.80, rgb: [255, 90, 210] },
    { t: 1.00, rgb: [255, 235, 255] },
  ],
};

export const RAMP_NAMES = Object.keys(RAMP_PRESETS) as (keyof typeof RAMP_PRESETS)[];

function sampleRamp(stops: RampStop[], t: number): { rgb: [number, number, number]; a: number } {
  const s = [...stops].sort((a, b) => a.t - b.t);
  if (t <= s[0].t) return { rgb: s[0].rgb, a: s[0].a ?? 1 };
  if (t >= s[s.length - 1].t) return { rgb: s[s.length - 1].rgb, a: s[s.length - 1].a ?? 1 };
  for (let i = 0; i < s.length - 1; i++) {
    if (t >= s[i].t && t <= s[i + 1].t) {
      const f = (t - s[i].t) / (s[i + 1].t - s[i].t);
      const aa = s[i].a ?? 1, ba = s[i + 1].a ?? 1;
      return {
        rgb: [
          Math.round(s[i].rgb[0] + (s[i + 1].rgb[0] - s[i].rgb[0]) * f),
          Math.round(s[i].rgb[1] + (s[i + 1].rgb[1] - s[i].rgb[1]) * f),
          Math.round(s[i].rgb[2] + (s[i + 1].rgb[2] - s[i].rgb[2]) * f),
        ],
        a: aa + (ba - aa) * f,
      };
    }
  }
  return { rgb: s[s.length - 1].rgb, a: s[s.length - 1].a ?? 1 };
}

/** Build a 256×1 RGBA texture (1024 bytes) for WebGL and Rust export. Alpha encodes per-stop opacity. */
export function buildRampRgba(stops: RampStop[]): Uint8Array {
  const data = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const { rgb: [r, g, b], a } = sampleRamp(stops, i / 255);
    data[i * 4 + 0] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = Math.round(a * 255);
  }
  return data;
}

/** CSS linear-gradient string for a ramp (used for preview strip). */
export function rampToCssGradient(stops: RampStop[]): string {
  const s = [...stops].sort((a, b) => a.t - b.t);
  const parts = s.map(st => `rgba(${st.rgb.join(",")},${st.a ?? 1}) ${(st.t * 100).toFixed(1)}%`);
  return `linear-gradient(to right, ${parts.join(", ")})`;
}
