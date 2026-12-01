const DEFAULT_MODEL = 'lumenova-strips/1';
const FALLBACK_MODEL = 'urine-test-strips-main/24';
const HOSTS = ['https://serverless.roboflow.com', 'https://detect.roboflow.com'];

// Lets a frontend hosted elsewhere (e.g. GitHub Pages) call this function.
const CORS = {
  'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

async function infer(host: string, model: string, key: string, image: string) {
  const url = `${host}/${model}?api_key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: image,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${host} ${model} responded ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = (await res.json()) as { predictions?: unknown };
  if (!data || !Array.isArray(data.predictions)) {
    throw new Error(`${host} ${model} returned no predictions array`);
  }
  return data;
}

export default async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const key = process.env.ROBOFLOW_API_KEY;
  if (!key) return json(500, { error: 'Server is missing ROBOFLOW_API_KEY' });

  let image: unknown;
  try {
    ({ image } = (await req.json()) as { image?: unknown });
  } catch {
    return json(400, { error: 'Body must be JSON: { "image": "<base64>" }' });
  }
  if (typeof image !== 'string' || image.length < 100) {
    return json(400, { error: 'Missing base64 image' });
  }
  // Strip any data URL prefix; Roboflow expects raw base64.
  const base64 = image.replace(/^data:image\/[a-z0-9.+]+;base64,/i, '');

  const primary = process.env.ROBOFLOW_MODEL || DEFAULT_MODEL;
  const models = primary === FALLBACK_MODEL ? [primary] : [primary, FALLBACK_MODEL];
  const errors: string[] = [];

  for (const model of models) {
    for (const host of HOSTS) {
      try {
        const result = await infer(host, model, key, base64);
        return json(200, { model, result });
      } catch (err) {
        // Never echo the key back
        errors.push(String((err as Error).message).replaceAll(key, '***'));
      }
    }
  }

  console.error('Roboflow inference failed', errors);
  return json(502, { error: 'Detection service unavailable', details: errors });
};

