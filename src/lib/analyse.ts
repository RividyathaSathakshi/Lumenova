import { converter } from 'culori';
import { matchColour, type PadKind } from './colour';
import type { Detection, UrineDetection } from './api';
import type { Box, UrineReading } from './records';
import { toneFor } from './urine';

const toLab = converter('lab');

export type UrineAnalysis = { readings: UrineReading[]; boxes: Box[] };

/**
 * Representative colour of one pad region.
 * 1. Use only the centre 50% of the detected box, away from pad edges and the strip.
 * 2. Drop specular highlights (very light, nearly colourless pixels) and the darkest
 *    10% (shadows and grain).
 * 3. Take the per channel median of what is left, which resists remaining outliers.
 */
export function padColour(ctx: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const x0 = Math.max(0, Math.floor((box.x + box.w * 0.25) * W));
  const y0 = Math.max(0, Math.floor((box.y + box.h * 0.25) * H));
  const x1 = Math.min(W, Math.ceil((box.x + box.w * 0.75) * W));
  const y1 = Math.min(H, Math.ceil((box.y + box.h * 0.75) * H));
  const data = ctx.getImageData(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)).data;
  const px: { rgb: [number, number, number]; l: number }[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const rgb: [number, number, number] = [data[i], data[i + 1], data[i + 2]];
    const lab = toLab({ mode: 'rgb', r: rgb[0] / 255, g: rgb[1] / 255, b: rgb[2] / 255 })!;
    const chroma = Math.hypot(lab.a ?? 0, lab.b ?? 0);
    if (lab.l > 96 && chroma < 6) continue; // glare
    px.push({ rgb, l: lab.l });
  }
  if (!px.length) return null;
  px.sort((a, b) => a.l - b.l);
  const kept = px.slice(Math.floor(px.length * 0.1));
  const median = (k: 0 | 1 | 2) => {
    const v = kept.map((p) => p.rgb[k]).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)];
  };
  return { rgb: [median(0), median(1), median(2)] as [number, number, number], pixels: kept.length };
}

/** Turns the backend's real detections into readings, matching colours with Culori. */
export function analyseDetections(canvas: HTMLCanvasElement, data: UrineDetection): UrineAnalysis {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const readings: UrineReading[] = [];
  for (const kind of ['glucose', 'ketone'] as PadKind[]) {
    const det: Detection | undefined = data.pads[kind];
    if (!det) continue;
    const colour = padColour(ctx, det.box);
    if (!colour) continue;
    const match = matchColour(kind, colour.rgb, colour.pixels);
    readings.push({
      key: kind,
      level: match.matched_level,
      tone: toneFor(kind, match.matched_level),
      source: 'camera',
      confidence: det.confidence,
      sampleHex: match.sample_hex,
      colour: match,
    });
  }
  const boxes: Box[] = data.detections
    .filter((d) => /glucose|ketone|strip/i.test(d.label))
    .map((d) => ({ ...d.box, label: d.label, confidence: d.confidence }));
  return { readings, boxes };
}
