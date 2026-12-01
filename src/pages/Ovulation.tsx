import { useRef, useState, type ChangeEvent, type MouseEvent } from 'react';
import { ArrowCounterClockwise, Camera, HandTap, ImageSquare } from '@phosphor-icons/react';
import { PageHeader } from '../components/PageHeader';
import { InlineMessage } from '../components/InlineMessage';
import { Disclaimer } from '../components/Disclaimer';
import { darknessAt, loadImage, toCanvas } from '../lib/image';

type Point = { x: number; y: number }; // fractions of image width and height
type Reading = { c: number; t: number; ratio: number };

const LEVELS = {
  Low: {
    tone: 'bg-surface-3 text-ink-2',
    text: 'The test line is lighter than the control. LH is at its usual level.',
  },
  Rising: {
    tone: 'bg-warn-soft text-warn',
    text: 'The test line is nearly as dark as the control. Your LH surge may be starting, so test again in 12 to 24 hours.',
  },
  Peak: {
    tone: 'bg-good-soft text-good',
    text: 'The test line is as dark as or darker than the control. These are your best days to try.',
  },
} as const;

type LevelName = keyof typeof LEVELS;

function levelFor(ratio: number): LevelName {
  if (ratio >= 1) return 'Peak';
  if (ratio >= 0.8) return 'Rising';
  return 'Low';
}

function Marker({ p, label }: { p: Point; label: string }) {
  return (
    <span
      className="pointer-events-none absolute flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-ink caption-5 text-surface animate-fade-up"
      style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, transform: 'translate(-50%, -50%)' }}
      aria-hidden
    >
      {label}
    </span>
  );
}

export default function Ovulation() {
  const cameraInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [preview, setPreview] = useState<string | null>(null);
  const [c, setC] = useState<Point | null>(null);
  const [t, setT] = useState<Point | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const img = await loadImage(file);
      const canvas = toCanvas(img, 1600);
      URL.revokeObjectURL(img.src);
      canvasRef.current = canvas;
      setPreview(canvas.toDataURL('image/jpeg', 0.9));
      resetTaps();
    } catch {
      setError('We could not open that photo. Please try a different image.');
    }
  }

  function resetTaps() {
    setC(null);
    setT(null);
    setReading(null);
  }

  function onTap(e: MouseEvent<HTMLImageElement>) {
    const canvas = canvasRef.current;
    if (!canvas || (c && t)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const point = {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
    if (!c) {
      setC(point);
      return;
    }
    setT(point);

    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const r = Math.max(3, Math.round(Math.max(canvas.width, canvas.height) * 0.008));
    const cd = darknessAt(ctx, c.x * canvas.width, c.y * canvas.height, r);
    const td = darknessAt(ctx, point.x * canvas.width, point.y * canvas.height, r);
    if (cd < 0.02) {
      setError('The C line looks blank there. Tap right on the control line, or retake the photo in better light.');
      resetTaps();
      return;
    }
    setError(null);
    setReading({ c: cd, t: td, ratio: td / cd });
  }

  const step = !c ? 'C' : !t ? 'T' : null;
  const level = reading ? levelFor(reading.ratio) : null;

  return (
    <div className="mx-auto max-w-hero px-4 pb-20 pt-24">
      <PageHeader eyebrow="Ovulation" title="Read your LH test">
        Photograph your ovulation strip, then tap the C line and the T line. Everything is analysed on
        your phone.
      </PageHeader>

      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={onFile} />
      <input ref={uploadInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={onFile} />

      <div className="mt-8 flex flex-col gap-4">
        {!preview && (
          <div className="card flex flex-col items-center gap-6 border-dashed p-8 text-center animate-fade-up">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-surface-2">
              <Camera size={32} weight="bold" aria-hidden />
            </span>
            <div>
              <p className="title-2">Add a photo of your LH strip</p>
              <p className="body-5 mt-1 text-ink-3">Fill the frame with the result window, in even light.</p>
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
          </div>
        )}

        {preview && (
          <>
            <p className="flex items-center gap-2 rounded-2xl bg-surface-2 p-4 body-6 text-ink-2" aria-live="polite">
              <HandTap size={20} weight="bold" className="shrink-0" aria-hidden />
              {step === 'C' && 'Step 1 of 2: tap the C (control) line.'}
              {step === 'T' && 'Step 2 of 2: now tap the T (test) line.'}
              {!step && 'Done. Tap Start over to measure again.'}
            </p>
            <figure className="relative overflow-hidden rounded-3xl border border-line bg-surface-2 animate-fade-up">
              <div className="relative mx-auto w-fit">
                <img
                  src={preview}
                  alt="Your LH strip. Tap the control line, then the test line."
                  onClick={onTap}
                  className={`block max-h-[60vh] w-auto max-w-full select-none ${step ? 'cursor-crosshair' : ''}`}
                  draggable={false}
                />
                {c && <Marker p={c} label="C" />}
                {t && <Marker p={t} label="T" />}
              </div>
            </figure>
          </>
        )}

        {error && <InlineMessage>{error}</InlineMessage>}

        {reading && level && (
          <article className="card p-6 animate-fade-up" aria-live="polite">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="caption-2 text-ink-3">LH level</p>
                <p className="heading-4 mt-1">{level}</p>
              </div>
              <span className={`rounded-full px-3 py-1 caption-5 ${LEVELS[level].tone}`}>
                Ratio {reading.ratio.toFixed(2)}
              </span>
            </div>
            <p className="body-5 mt-3 text-ink-2">{LEVELS[level].text}</p>
            <dl className="mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-surface-2 p-4 text-center">
              <div>
                <dt className="caption-4 text-ink-3">C darkness</dt>
                <dd className="title-4 mt-1">{reading.c.toFixed(2)}</dd>
              </div>
              <div>
                <dt className="caption-4 text-ink-3">T darkness</dt>
                <dd className="title-4 mt-1">{reading.t.toFixed(2)}</dd>
              </div>
              <div>
                <dt className="caption-4 text-ink-3">T / C</dt>
                <dd className="title-4 mt-1">{reading.ratio.toFixed(2)}</dd>
              </div>
            </dl>
            <ul className="mt-4 flex flex-col gap-1 caption-3 text-ink-3">
              <li>Low: below 0.8</li>
              <li>Rising: 0.8 to 1.0</li>
              <li>Peak: 1.0 or above, best days to try</li>
            </ul>
          </article>
        )}

        {preview && (
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className="btn btn-primary flex-1" onClick={resetTaps} disabled={!c}>
              <ArrowCounterClockwise size={20} weight="bold" aria-hidden />
              Start over
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => cameraInput.current?.click()}>
              <Camera size={20} weight="bold" aria-hidden />
              New photo
            </button>
          </div>
        )}

        <Disclaimer />
      </div>
    </div>
  );
}
