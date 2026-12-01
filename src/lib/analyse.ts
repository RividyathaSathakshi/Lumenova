import { matchColour, padKind, rgbToHex, type PadKind } from './colour';
import { averageRgb } from './image';
import type { DetectResponse, Prediction } from './api';
import type { Box, UrineReading } from './records';
import { toneFor } from './urine';

export type UrineAnalysis = {
  readings: UrineReading[];
  boxes: Box[];
  foundStrip: boolean;
};

/**
 * Turns detections into readings. For each glucose and ketone pad, the most
 * confident box is used, its centre 50% is averaged, and the colour is matched
 * against the chart with CIEDE2000.
 */
export function analyseDetections(canvas: HTMLCanvasElement, data: DetectResponse): UrineAnalysis {
  const reported = data.result.image;
  const sx = reported?.width ? canvas.width / reported.width : 1;
  const sy = reported?.height ? canvas.height / reported.height : 1;
  const preds: Prediction[] = (data.result.predictions ?? []).map((p) => ({
    ...p,
    x: p.x * sx,
    y: p.y * sy,
    width: p.width * sx,
    height: p.height * sy,
  }));

  const best = new Map<PadKind, Prediction>();
  for (const p of preds) {
    const kind = padKind(p.class);
    if (!kind) continue;
    const cur = best.get(kind);
    if (!cur || p.confidence > cur.confidence) best.set(kind, p);
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const readings: UrineReading[] = (['glucose', 'ketone'] as PadKind[])
    .filter((k) => best.has(k))
    .map((kind) => {
      const p = best.get(kind)!;
      const w = p.width * 0.5;
      const h = p.height * 0.5;
      const rgb = averageRgb(ctx, p.x - w / 2, p.y - h / 2, w, h);
      const match = matchColour(kind, rgb);
      return {
        key: kind,
        level: match.level,
        tone: toneFor(kind, match.level),
        source: 'camera',
        confidence: p.confidence,
        sampleHex: rgbToHex(rgb),
      };
    });

  const keep = preds.filter((p) => padKind(p.class) || p.class.toLowerCase().includes('strip'));
  const boxes: Box[] = keep.map((p) => ({
    x: (p.x - p.width / 2) / canvas.width,
    y: (p.y - p.height / 2) / canvas.height,
    w: p.width / canvas.width,
    h: p.height / canvas.height,
    label: p.class,
    confidence: p.confidence,
  }));

  return { readings, boxes, foundStrip: preds.some((p) => p.class.toLowerCase().includes('strip')) };
}
