import { converter, differenceCiede2000, parse, type Color } from 'culori';
import { getChart, type ChartLevel, type ReferenceChart } from './charts';

export type PadKind = 'glucose' | 'ketone';
export type Level = ChartLevel['level'];

const toLab = converter('lab');
const diff = differenceCiede2000();

/** Kept for components that draw the chart swatches. */
export const PALETTES: Record<PadKind, ChartLevel[]> = getChart().pads;

export function padKind(className: string): PadKind | null {
  const c = className.toLowerCase();
  if (c.includes('glucose')) return 'glucose';
  if (c.includes('ketone')) return 'ketone';
  return null;
}

export function rgbToHex([r, g, b]: [number, number, number]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

export type ColourMatch = {
  sample_hex: string;
  lab: [number, number, number];
  matched_level: Level;
  delta_e: number;
  runner_up_delta_e: number | null;
  chart_id: string;
  chart_validated: boolean;
  pixels_used: number;
};

/**
 * Converts the sample to CIELAB and finds the nearest chart colour by CIEDE2000.
 * The runner up distance shows how clear cut the match was.
 */
export function matchColour(
  kind: PadKind,
  rgb: [number, number, number],
  pixelsUsed: number,
  chart: ReferenceChart = getChart(),
): ColourMatch {
  const sample: Color = { mode: 'rgb', r: rgb[0] / 255, g: rgb[1] / 255, b: rgb[2] / 255 };
  const lab = toLab(sample)!;
  const scored = chart.pads[kind]
    .map((sw) => ({ sw, d: diff(sample, parse(sw.hex)!) }))
    .sort((a, b) => a.d - b.d);
  return {
    sample_hex: rgbToHex(rgb),
    lab: [round(lab.l), round(lab.a), round(lab.b)],
    matched_level: scored[0].sw.level,
    delta_e: round(scored[0].d),
    runner_up_delta_e: scored[1] ? round(scored[1].d) : null,
    chart_id: chart.id,
    chart_validated: chart.validated,
    pixels_used: pixelsUsed,
  };
}

const round = (n: number) => Math.round(n * 100) / 100;
