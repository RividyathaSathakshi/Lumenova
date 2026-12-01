/** Load a File into an HTMLImageElement (handles EXIF orientation via the browser). */
export function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read this image'));
    };
    img.src = url;
  });
}

/** Draw the image into a canvas no larger than maxSide on its longest edge. */
export function toCanvas(img: HTMLImageElement | HTMLCanvasElement, maxSide: number) {
  const sw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const sh = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

/** Average RGB of a rectangle (clamped to the canvas). */
export function averageRgb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): [number, number, number] {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(cw, Math.ceil(x + w));
  const y1 = Math.min(ch, Math.ceil(y + h));
  const sw = Math.max(1, x1 - x0);
  const sh = Math.max(1, y1 - y0);
  const data = ctx.getImageData(x0, y0, sw, sh).data;
  let r = 0, g = 0, b = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  return [r / n, g / n, b / n];
}

/** Relative luminance (0..1) of an sRGB triplet in 0..255. */
export function luminance([r, g, b]: [number, number, number]) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Quick photo quality check on a small greyscale copy.
 * brightness: mean luma 0..255. sharpness: variance of the Laplacian.
 */
export function photoQuality(source: HTMLCanvasElement) {
  const size = 256;
  const scale = size / Math.max(source.width, source.height);
  const w = Math.max(8, Math.round(source.width * scale));
  const h = Math.max(8, Math.round(source.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const grey = new Float32Array(w * h);
  let sum = 0;
  let clipped = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    grey[p] = v;
    sum += v;
    if (d[i] >= 252 && d[i + 1] >= 252 && d[i + 2] >= 252) clipped++;
  }
  const brightness = sum / grey.length;
  /** Share of pixels blown out to pure white, a sign of glare or overexposure. */
  const clippedShare = clipped / grey.length;

  let lapSum = 0, lapSq = 0, count = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = grey[i - w] + grey[i + w] + grey[i - 1] + grey[i + 1] - 4 * grey[i];
      lapSum += lap;
      lapSq += lap * lap;
      count++;
    }
  }
  const mean = lapSum / count;
  const sharpness = lapSq / count - mean * mean;
  return { brightness, sharpness, clippedShare };
}

export const MIN_BRIGHTNESS = 45;
export const MIN_SHARPNESS = 8;

/** Average of (1 minus luminance) over a square of half size r around (cx, cy). 0 is white, 1 is black. */
export function darknessAt(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const x0 = Math.max(0, Math.round(cx - r));
  const y0 = Math.max(0, Math.round(cy - r));
  const x1 = Math.min(ctx.canvas.width, Math.round(cx + r) + 1);
  const y1 = Math.min(ctx.canvas.height, Math.round(cy + r) + 1);
  const data = ctx.getImageData(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)).data;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += 1 - luminance([data[i], data[i + 1], data[i + 2]]);
  }
  return sum / (data.length / 4);
}

export type QualityIssue = 'dark' | 'bright' | 'blur';

export const QUALITY_MESSAGES: Record<QualityIssue, string> = {
  dark: 'The photo looks too dark. Move to daylight or a bright room and try again.',
  bright: 'The photo looks washed out. Avoid direct flash or glare on the strip.',
  blur: 'The photo looks blurry. Hold the phone steady and tap the screen to focus.',
};

export function assessQuality(canvas: HTMLCanvasElement): QualityIssue[] {
  const q = photoQuality(canvas);
  const issues: QualityIssue[] = [];
  if (q.brightness < MIN_BRIGHTNESS) issues.push('dark');
  // White paper is bright by design, so look for clipped highlights rather than mean brightness.
  if (q.clippedShare > 0.3) issues.push('bright');
  if (q.sharpness < MIN_SHARPNESS) issues.push('blur');
  return issues;
}

/** Downscaled JPEG data URL for storage. */
export function snapshot(source: HTMLCanvasElement, maxSide = 480, quality = 0.72) {
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
  const c = document.createElement('canvas');
  c.width = Math.round(source.width * scale);
  c.height = Math.round(source.height * scale);
  c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}
