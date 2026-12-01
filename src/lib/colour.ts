import { differenceCiede2000, parse, type Color } from 'culori';

export type PadKind = 'glucose' | 'ketone';
export type Level = 'Negative' | 'Trace' | '1+' | '2+' | '3+';

type Swatch = { level: Level; hex: string };

/** Approximate reference charts. Real kits differ; see the limitations note. */
export const PALETTES: Record<PadKind, Swatch[]> = {
  glucose: [
    { level: 'Negative', hex: '#7FCBC4' },
    { level: 'Trace', hex: '#8FC9A0' },
    { level: '1+', hex: '#8DB36B' },
    { level: '2+', hex: '#8A8F3F' },
    { level: '3+', hex: '#6B5A2A' },
  ],
  ketone: [
    { level: 'Negative', hex: '#F2D8C9' },
    { level: 'Trace', hex: '#E9B9B0' },
    { level: '1+', hex: '#D98C93' },
    { level: '2+', hex: '#B85A73' },
    { level: '3+', hex: '#7E2E52' },
  ],
};

const diff = differenceCiede2000();

export function padKind(className: string): PadKind | null {
  const c = className.toLowerCase();
  if (c.includes('glucose')) return 'glucose';
  if (c.includes('ketone')) return 'ketone';
  return null;
}

export function rgbToHex([r, g, b]: [number, number, number]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** Nearest chart colour by CIEDE2000 distance (computed in CIELAB). */
export function matchColour(kind: PadKind, rgb: [number, number, number]) {
  const sample: Color = { mode: 'rgb', r: rgb[0] / 255, g: rgb[1] / 255, b: rgb[2] / 255 };
  let best = PALETTES[kind][0];
  let bestDelta = Infinity;
  for (const sw of PALETTES[kind]) {
    const d = diff(sample, parse(sw.hex)!);
    if (d < bestDelta) {
      bestDelta = d;
      best = sw;
    }
  }
  return { level: best.level, swatch: best.hex, deltaE: bestDelta };
}
