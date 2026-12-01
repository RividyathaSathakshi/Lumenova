import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowCounterClockwise,
  Camera,
  ClockCounterClockwise,
  ImageSquare,
  Flask,
  MagicWand,
  Sun,
} from '@phosphor-icons/react';
import { PageHeader } from '../components/PageHeader';
import { InlineMessage } from '../components/InlineMessage';
import { Disclaimer } from '../components/Disclaimer';
import { ResultCard, ResultCardSkeleton } from '../components/ResultCard';
import { matchColour, meaningFor, padKind, rgbToHex, statusFor, type PadKind } from '../lib/colour';
import {
  averageRgb,
  loadImage,
  MIN_BRIGHTNESS,
  MIN_SHARPNESS,
  photoQuality,
  toCanvas,
} from '../lib/image';
import { newId, saveScan, type PadResult } from '../lib/history';
import { SAMPLE_DETECTION, SAMPLE_IMAGE } from '../lib/sample';

const NOT_FOUND = 'We could not find the pads. Retake the photo in good light on a white background.';
const MAX_SIDE = 1280;
const DETECT_URL = import.meta.env.VITE_DETECT_URL || '/.netlify/functions/detect';

type Prediction = {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  class: string;
};

type DetectResponse = {
  model: string;
  result: { predictions: Prediction[]; image?: { width: number; height: number } };
};

type Phase = 'empty' | 'ready' | 'loading' | 'done';

const BOX_COLOURS: Record<string, string> = {
  glucose: '#0F766E',
  ketone: '#BE185D',
  other: '#0A0A0A',
};

function drawDetections(source: HTMLCanvasElement, target: HTMLCanvasElement, preds: Prediction[]) {
  target.width = source.width;
  target.height = source.height;
  const ctx = target.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  const unit = Math.max(source.width, source.height) / 400;
  const font = Math.round(12 * unit);
  ctx.font = `700 ${font}px Manrope, system-ui, sans-serif`;
  ctx.textBaseline = 'top';

  // Draw larger boxes first so pad labels stay on top.
  const sorted = [...preds].sort((a, b) => b.width * b.height - a.width * a.height);
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const hits = (r: { x: number; y: number; w: number; h: number }) =>
    placed.some((o) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
  for (const p of sorted) {
    const kind = padKind(p.class) ?? 'other';
    const colour = BOX_COLOURS[kind];
    const x = p.x - p.width / 2;
    const y = p.y - p.height / 2;
    ctx.lineWidth = Math.max(2, 2 * unit);
    ctx.strokeStyle = colour;
    ctx.strokeRect(x, y, p.width, p.height);

    const label = `${p.class} ${Math.round(p.confidence * 100)}%`;
    const pad = 4 * unit;
    const tw = ctx.measureText(label).width + pad * 2;
    const th = font + pad * 2;
    const lx = Math.min(Math.max(0, x), source.width - tw);
    const above = y - th >= 0 ? y - th : y + p.height;
    const below = y + p.height + th <= source.height ? y + p.height : y - th;
    const ly = hits({ x: lx, y: above, w: tw, h: th }) ? below : above;
    placed.push({ x: lx, y: ly, w: tw, h: th });
    ctx.fillStyle = colour;
    ctx.fillRect(lx, ly, tw, th);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, lx + pad, ly + pad);
  }
}

function thumbnail(source: HTMLCanvasElement) {
  const side = 240;
  const scale = side / Math.max(source.width, source.height);
  const c = document.createElement('canvas');
  c.width = Math.round(source.width * scale);
  c.height = Math.round(source.height * scale);
  c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.6);
}

export default function Scan() {
  const cameraInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const workCanvas = useRef<HTMLCanvasElement | null>(null);
  const outCanvas = useRef<HTMLCanvasElement>(null);

  const [phase, setPhase] = useState<Phase>('empty');
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pads, setPads] = useState<PadResult[]>([]);
  const [detections, setDetections] = useState<Prediction[]>([]);
  const [isSample, setIsSample] = useState(false);

  useEffect(() => {
    if (phase === 'done' && workCanvas.current && outCanvas.current) {
      drawDetections(workCanvas.current, outCanvas.current, detections);
    }
  }, [phase, detections]);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setPads([]);
    setIsSample(false);
    try {
      const img = await loadImage(file);
      const canvas = toCanvas(img, MAX_SIDE);
      URL.revokeObjectURL(img.src);
      workCanvas.current = canvas;
      setPreview(canvas.toDataURL('image/jpeg', 0.9));
      setPhase('ready');
    } catch {
      setError('We could not open that photo. Please try a different image.');
      setPhase('empty');
    }
  }

  async function trySample() {
    setError(null);
    setPads([]);
    try {
      const blob = await fetch(SAMPLE_IMAGE).then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.blob();
      });
      const img = await loadImage(blob);
      const canvas = toCanvas(img, MAX_SIDE);
      URL.revokeObjectURL(img.src);
      workCanvas.current = canvas;
      setPreview(canvas.toDataURL('image/jpeg', 0.9));
      setIsSample(true);
      setPhase('ready');
    } catch {
      setError('We could not load the sample strip. Please try again.');
    }
  }

  function reset() {
    setIsSample(false);
    workCanvas.current = null;
    setPreview(null);
    setPads([]);
    setDetections([]);
    setError(null);
    setPhase('empty');
  }

  async function analyse() {
    const canvas = workCanvas.current;
    if (!canvas || !preview) return;
    setError(null);

    const q = photoQuality(canvas);
    if (!isSample && (q.brightness < MIN_BRIGHTNESS || q.sharpness < MIN_SHARPNESS)) {
      setError(NOT_FOUND);
      return;
    }

    setPhase('loading');
    let data: DetectResponse;
    if (isSample) {
      // Short pause so the sample feels like the real flow.
      await new Promise((r) => setTimeout(r, 900));
      data = SAMPLE_DETECTION;
    } else try {
      const res = await fetch(DETECT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: preview.split(',')[1] }),
      });
      // Static hosts (e.g. GitHub Pages) answer with an HTML error page, not JSON.
      if (!(res.headers.get('content-type') ?? '').includes('application/json')) {
        setError('Live scanning is not switched on for this preview yet. Tap Try a sample strip to see how it works.');
        setPhase('ready');
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      data = (await res.json()) as DetectResponse;
    } catch {
      setError('We could not reach the reader right now. Check your connection and try again.');
      setPhase('ready');
      return;
    }

    // Map coordinates back onto our canvas if the service reports a different size.
    const reported = data.result.image;
    const sx = reported?.width ? canvas.width / reported.width : 1;
    const sy = reported?.height ? canvas.height / reported.height : 1;
    const preds = (data.result.predictions ?? []).map((p) => ({
      ...p,
      x: p.x * sx,
      y: p.y * sy,
      width: p.width * sx,
      height: p.height * sy,
    }));

    // Best detection per pad type.
    const best = new Map<PadKind, Prediction>();
    for (const p of preds) {
      const kind = padKind(p.class);
      if (!kind) continue;
      const cur = best.get(kind);
      if (!cur || p.confidence > cur.confidence) best.set(kind, p);
    }

    if (best.size === 0) {
      setError(NOT_FOUND);
      setPhase('ready');
      return;
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const results: PadResult[] = (['glucose', 'ketone'] as PadKind[])
      .filter((k) => best.has(k))
      .map((kind) => {
        const p = best.get(kind)!;
        // Centre 50% of the box avoids the pad edges and the strip backing.
        const w = p.width * 0.5;
        const h = p.height * 0.5;
        const rgb = averageRgb(ctx, p.x - w / 2, p.y - h / 2, w, h);
        const match = matchColour(kind, rgb);
        return {
          kind,
          level: match.level,
          status: statusFor(match.level),
          meaning: meaningFor(kind, match.level),
          confidence: p.confidence,
          sampleHex: rgbToHex(rgb),
          swatchHex: match.swatch,
        };
      });

    if (!isSample) saveScan({
      id: newId(),
      createdAt: new Date().toISOString(),
      model: data.model,
      thumbnail: thumbnail(canvas),
      pads: results,
    });

    setDetections(preds);
    setPads(results);
    setPhase('done');
  }

  return (
    <div className="mx-auto max-w-hero px-4 pb-20 pt-24">
      <PageHeader eyebrow="Scan" title="Read your strip">
        Lay the strip flat on white paper in good light, then take a clear photo from above.
      </PageHeader>

      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={onFile}
      />
      <input
        ref={uploadInput}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={onFile}
      />

      <div className="mt-8 flex flex-col gap-4">
        {phase === 'empty' && (
          <div className="card flex flex-col items-center gap-6 border-dashed p-8 text-center animate-fade-up">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-surface-2">
              <Camera size={32} weight="bold" aria-hidden />
            </span>
            <div>
              <p className="title-2">Add a photo of your strip</p>
              <p className="body-5 mt-1 text-ink-3">Glucose and ketone pads are read automatically.</p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <button type="button" className="btn btn-primary" onClick={() => cameraInput.current?.click()}>
                <Camera size={20} weight="bold" aria-hidden />
                Take a photo
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => uploadInput.current?.click()}>
                <ImageSquare size={20} weight="bold" aria-hidden />
                Upload a photo
              </button>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={trySample}>
              <Flask size={18} weight="bold" aria-hidden />
              Try a sample strip
            </button>
            <ul className="flex flex-col gap-2 text-left">
              {[
                'Read the strip at the time printed on the bottle',
                'Use daylight or a bright room, no flash glare',
                'Keep the whole strip in the frame',
              ].map((t) => (
                <li key={t} className="flex items-center gap-2 body-5 text-ink-2">
                  <Sun size={16} weight="bold" className="shrink-0 text-ink-3" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        )}

        {preview && phase !== 'done' && (
          <figure className="relative overflow-hidden rounded-3xl border border-line bg-surface-2 animate-fade-up">
            <img
              src={preview}
              alt="Your strip photo"
              className={`max-h-[60vh] w-full object-contain ease-motion ${phase === 'loading' ? 'opacity-50' : ''}`}
            />
            {phase === 'loading' && <div className="skeleton absolute inset-0 rounded-none opacity-60" aria-hidden />}
          </figure>
        )}

        {phase === 'done' && (
          <figure className="overflow-hidden rounded-3xl border border-line bg-surface-2 animate-fade-up">
            <canvas
              ref={outCanvas}
              className="block max-h-[60vh] w-full object-contain"
              role="img"
              aria-label="Your strip photo with detected pads outlined"
            />
          </figure>
        )}

        {error && <InlineMessage>{error}</InlineMessage>}
        {error && !isSample && phase === 'ready' && (
          <button type="button" className="btn btn-secondary" onClick={trySample}>
            <Flask size={20} weight="bold" aria-hidden />
            Try a sample strip
          </button>
        )}

        {(phase === 'ready' || phase === 'loading') && (
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={analyse}
              disabled={phase === 'loading'}
              aria-busy={phase === 'loading'}
            >
              <MagicWand size={20} weight="bold" aria-hidden />
              {phase === 'loading' ? 'Analysing' : 'Analyse'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => cameraInput.current?.click()}
              disabled={phase === 'loading'}
            >
              <ArrowCounterClockwise size={20} weight="bold" aria-hidden />
              Retake
            </button>
          </div>
        )}

        {phase === 'loading' && (
          <div className="flex flex-col gap-4" aria-live="polite">
            <span className="sr-only">Analysing your photo</span>
            <ResultCardSkeleton />
            <ResultCardSkeleton />
          </div>
        )}

        {phase === 'done' && (
          <section aria-live="polite" aria-label="Results" className="flex flex-col gap-4">
            {isSample && (
              <p className="flex items-start gap-2 rounded-2xl bg-surface-2 p-4 body-6 text-ink-2">
                <Flask size={20} weight="bold" className="mt-0.5 shrink-0" aria-hidden />
                Sample result. Pads found by our YOLO26 model on a real strip photo, colours read live on your phone. Not saved to history.
              </p>
            )}
            {pads.map((pad, i) => (
              <ResultCard key={pad.kind} pad={pad} delay={i * 80} />
            ))}
            <Disclaimer />
            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" className="btn btn-primary flex-1" onClick={reset}>
                <Camera size={20} weight="bold" aria-hidden />
                Scan another strip
              </button>
              <Link to="/history" className="btn btn-secondary">
                <ClockCounterClockwise size={20} weight="bold" aria-hidden />
                View history
              </Link>
            </div>
          </section>
        )}

        {phase !== 'done' && <Disclaimer />}
      </div>
    </div>
  );
}
