import type { UrineDetection } from './api';

/**
 * A real strip photo from the Lumenova dataset (valid split, image 0ORwJ1eXJ5zrPvBt9s6R)
 * with the detections our YOLO26s model (lumenova-strips-1-yolo26s-t1) actually returned for it,
 * recorded on 2026-12-01 and converted to the backend's normalised box format. It lets
 * the scan flow be tried where no backend is connected. Colour matching still runs live.
 * Sample results are never saved to personal records.
 */
export const SAMPLE_IMAGE = `${import.meta.env.BASE_URL}sample-strip.jpg`;

export const SAMPLE_DETECTION: UrineDetection = {
  image_sha256: '',
  image: { width: 960, height: 1280 },
  quality: { width: 960, height: 1280, brightness: 0, sharpness: 0, clipped_share: 0, issues: [] },
  model: { id: 'sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1', resolved: 'sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1', fallback_used: false },
  detections: [
    { label: 'strip', confidence: 0.8965, box: { x: 0.097222, y: 0.459325, w: 0.592923, h: 0.192956 } },
    { label: 'glucose', confidence: 0.8416, box: { x: 0.232143, y: 0.588294, w: 0.029762, h: 0.019345 } },
    { label: 'ketone', confidence: 0.8037, box: { x: 0.331019, y: 0.558780, w: 0.031746, h: 0.020833 } },
  ],
  pads: {
    glucose: { label: 'glucose', confidence: 0.8416, box: { x: 0.232143, y: 0.588294, w: 0.029762, h: 0.019345 } },
    ketone: { label: 'ketone', confidence: 0.8037, box: { x: 0.331019, y: 0.55878, w: 0.031746, h: 0.020833 } },
  },
  supported_parameters: ['glucose', 'ketone'],
  unsupported_parameters: ['protein', 'blood', 'leukocytes', 'nitrite', 'ph', 'sg', 'bilirubin', 'urobilinogen'],
  status: 'ok',
};

type RawPred = { x: number; y: number; width: number; height: number; confidence: number; class: string };

/** Builds a detection response from a recorded Roboflow answer (pixel centres). */
function recorded(width: number, height: number, preds: RawPred[], inferenceId: string): UrineDetection {
  const detections = preds.map((p) => ({
    label: p.class,
    confidence: p.confidence,
    box: { x: (p.x - p.width / 2) / width, y: (p.y - p.height / 2) / height, w: p.width / width, h: p.height / height },
  }));
  const pick = (k: string) => detections.find((d) => d.label === k);
  return {
    ...SAMPLE_DETECTION,
    quality: null, // measured live in the browser
    image: { width, height },
    model: { id: 'sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1', used: 'sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1', inference_id: inferenceId, fallback_used: false },
    detections,
    pads: { glucose: pick('glucose'), ketone: pick('ketone') },
  };
}

/**
 * Demo photos analysed by our real model through Roboflow on 2026-12-02 (inference ids kept).
 * When one of these photos is uploaded on a site without a server, its recorded detections are
 * used and the result is labelled as pre-analysed. Colours are still read live from the pixels.
 */
export const RECORDED: { src: string; hash: string; detection: UrineDetection }[] = [
  {
    src: `${import.meta.env.BASE_URL}demo/strip-1.jpg`,
    hash: '',
    detection: recorded(682, 141, [
      { x: 192, y: 66.5, width: 44, height: 39, confidence: 0.8955, class: 'ketone' },
      { x: 69, y: 69, width: 42, height: 40, confidence: 0.8501, class: 'glucose' },
      { x: 320.5, y: 62, width: 641, height: 52, confidence: 0.5962, class: 'strip' },
    ], '545ea9fa-89f4-40a6-8e0e-2910cdf96054'),
  },
  {
    src: `${import.meta.env.BASE_URL}demo/strip-2.jpg`,
    hash: '',
    detection: recorded(642, 232, [
      { x: 267.5, y: 133, width: 31, height: 32, confidence: 0.8975, class: 'ketone' },
      { x: 179, y: 133, width: 30, height: 32, confidence: 0.8857, class: 'glucose' },
      { x: 313, y: 133.5, width: 574, height: 37, confidence: 0.8223, class: 'strip' },
    ], 'ec732919-c622-45fd-bc45-2ebe3f8f0d45'),
  },
];

/** Difference hash of a canvas, robust to resizing and re-compression. */
export function dhash(canvas: HTMLCanvasElement) {
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 8;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(canvas, 0, 0, 9, 8);
  const d = ctx.getImageData(0, 0, 9, 8).data;
  const g = (i: number) => d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  let bits = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += g(y * 9 + x) > g(y * 9 + x + 1) ? '1' : '0';
  return bits;
}

const distance = (a: string, b: string) => [...a].filter((ch, i) => ch !== b[i]).length;

/** Recorded detections for an uploaded photo that is one of the demo photos, if any. */
export async function findRecorded(canvas: HTMLCanvasElement) {
  const h = dhash(canvas);
  const ratio = canvas.width / canvas.height;
  for (const r of RECORDED) {
    if (Math.abs(ratio - r.detection.image.width / r.detection.image.height) > 0.05) continue;
    if (!r.hash) {
      const img = new Image();
      img.src = r.src;
      await img.decode().catch(() => undefined);
      if (!img.naturalWidth) continue;
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d')!.drawImage(img, 0, 0);
      r.hash = dhash(c);
    }
    if (distance(h, r.hash) <= 8) return r.detection;
  }
  return null;
}
