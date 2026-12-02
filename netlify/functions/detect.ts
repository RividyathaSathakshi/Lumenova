/**
 * Urine strip pad detection for Netlify deployments. Mirrors POST /api/analysis/urine in
 * the FastAPI backend (backend/app/routers/analysis.py) so the frontend handles both the
 * same way. The Roboflow key comes from ROBOFLOW_API_KEY and never reaches the browser.
 *
 * Our model: sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1 (YOLO26s; strip, glucose,
 * ketone). Backup if it fails: urine-test-strips-main/24. The model only finds where the
 * pads are; the level is read in the browser from the pad colour.
 */

const PRIMARY = process.env.ROBOFLOW_MODEL || 'sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1';
const FALLBACK = process.env.ROBOFLOW_FALLBACK_MODEL ?? 'urine-test-strips-main/24';
const HOST = 'https://serverless.roboflow.com';
const MIN_PAD_CONFIDENCE = Number(process.env.MIN_PAD_CONFIDENCE || 0.5);
const SUPPORTED = ['glucose', 'ketone'] as const;
const UNSUPPORTED = ['protein', 'blood', 'leukocytes', 'nitrite', 'ph', 'sg', 'bilirubin', 'urobilinogen'];

type Pred = { x: number; y: number; width: number; height: number; confidence: number; class: string };
type Det = { label: string; confidence: number; box: { x: number; y: number; w: number; h: number } };
class Fail extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function call(model: string, key: string, image: string) {
  let res: Response;
  try {
    res = await fetch(`${HOST}/${model}?api_key=${encodeURIComponent(key)}&confidence=40`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: image,
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    throw (e as Error).name === 'TimeoutError'
      ? new Fail(504, 'roboflow_timeout', 'The detection model took too long to answer. Please try again.')
      : new Fail(502, 'roboflow_unreachable', 'Could not reach the detection model.');
  }
  if (res.status === 401 || res.status === 403) throw new Fail(502, 'roboflow_auth', "The detection model rejected the server's API key.");
  if (res.status === 429) throw new Fail(429, 'roboflow_rate_limited', 'The detection model is busy. Please try again shortly.');
  if (!res.ok) throw new Fail(502, 'roboflow_error', 'The detection model returned an error.');
  const data = (await res.json()) as { predictions?: Pred[]; image?: { width: number; height: number }; resolved_model?: { model_id?: string }; inference_id?: string };
  if (!Array.isArray(data.predictions) || !data.image?.width) throw new Fail(502, 'roboflow_bad_response', 'The detection model returned an unexpected response.');
  const { width: iw, height: ih } = data.image;
  const detections: Det[] = data.predictions.map((p) => ({
    label: String(p.class),
    confidence: Number(p.confidence),
    box: { x: Math.max(0, (p.x - p.width / 2) / iw), y: Math.max(0, (p.y - p.height / 2) / ih), w: p.width / iw, h: p.height / ih },
  }));
  return { detections, image: data.image, meta: { used: model, resolved: data.resolved_model?.model_id ?? null, inference_id: data.inference_id ?? null } };
}

export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: { code: 'method_not_allowed', message: 'Use POST.' } });
  const key = process.env.ROBOFLOW_API_KEY;
  if (!key) return json(503, { error: { code: 'roboflow_not_configured', message: 'Strip detection is not configured on this server (ROBOFLOW_API_KEY).' } });
  let image: unknown;
  try {
    ({ image } = (await req.json()) as { image?: unknown });
  } catch {
    return json(400, { error: { code: 'bad_request', message: 'Body must be JSON: { "image": "<base64>" }' } });
  }
  if (typeof image !== 'string' || image.length < 100 || image.length > 12_000_000) {
    return json(400, { error: { code: 'bad_request', message: 'Send the photo as a base64 string.' } });
  }
  const b64 = image.replace(/^data:image\/[a-z0-9.+]+;base64,/i, '');

  let result: Awaited<ReturnType<typeof call>>;
  let fallbackUsed = false;
  let primaryError: string | undefined;
  try {
    result = await call(PRIMARY, key, b64);
  } catch (e) {
    const f = e as Fail;
    if (!FALLBACK || f.code === 'roboflow_auth') return json(f.status ?? 502, { error: { code: f.code, message: f.message } });
    try {
      result = await call(FALLBACK, key, b64);
      fallbackUsed = true;
      primaryError = f.code;
    } catch (e2) {
      const g = e2 as Fail;
      return json(g.status ?? 502, { error: { code: g.code, message: g.message } });
    }
  }

  const pads: Record<string, Det> = {};
  const low: Record<string, number> = {};
  for (const d of result.detections) {
    const param = SUPPORTED.find((p) => d.label.toLowerCase().includes(p));
    if (!param) continue;
    if (d.confidence < MIN_PAD_CONFIDENCE) low[param] = Math.max(low[param] ?? 0, d.confidence);
    else if (!pads[param] || d.confidence > pads[param].confidence) pads[param] = d;
  }
  for (const p of Object.keys(pads)) delete low[p];
  const found = SUPPORTED.filter((p) => pads[p]);

  return json(200, {
    image_sha256: '',
    image: result.image,
    quality: null, // measured in the browser before upload
    model: { id: PRIMARY, fallback: FALLBACK || null, configured: true, ...result.meta, fallback_used: fallbackUsed, primary_error: primaryError },
    detections: result.detections,
    pads,
    supported_parameters: SUPPORTED,
    unsupported_parameters: UNSUPPORTED,
    status: found.length ? 'ok' : Object.keys(low).length ? 'low_confidence' : 'no_pads',
    min_pad_confidence: MIN_PAD_CONFIDENCE,
    low_confidence_pads: low,
    missing_pads: SUPPORTED.filter((p) => !pads[p]),
  });
};
