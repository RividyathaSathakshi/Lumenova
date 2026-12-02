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
