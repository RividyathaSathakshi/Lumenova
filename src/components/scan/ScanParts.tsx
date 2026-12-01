import { forwardRef, useImperativeHandle, useRef, type ChangeEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import type { Box } from '../../lib/records';
import { loadImage, toCanvas } from '../../lib/image';

const ease = [0.22, 1, 0.36, 1] as const;

export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Progress">
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors duration-300 ${
                done ? 'bg-lavender-600 text-white' : active ? 'bg-lavender-100 text-lavender-700 ring-2 ring-lavender-400' : 'bg-white text-ink-4 ring-1 ring-line'
              }`}
            >
              {done ? <Check size={14} strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            <span className={`hidden truncate text-xs font-semibold sm:block ${active ? 'text-ink' : 'text-ink-3'}`}>{s}</span>
            {i < steps.length - 1 && <span className={`h-px flex-1 ${done ? 'bg-lavender-400' : 'bg-line'}`} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

export function GuideStep({ index, title, children }: { index: number; title: string; children: ReactNode }) {
  return (
    <motion.li
      className="flex gap-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.05 * index, ease }}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender-100 text-sm font-bold text-lavender-700">
        {index}
      </span>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="muted mt-0.5">{children}</p>
      </div>
    </motion.li>
  );
}

/** Phone frame showing where the strip should sit. */
export function PositioningGuide({ children, caption }: { children: ReactNode; caption: string }) {
  return (
    <figure className="flex flex-col items-center">
      <div className="relative w-56 rounded-[2.25rem] border-[6px] border-ink/85 bg-white p-3 shadow-lift">
        <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-ink/15" aria-hidden />
        <div className="relative flex aspect-[3/4] items-center justify-center rounded-2xl bg-[#FDFDFE] ring-1 ring-line">
          <div className="absolute inset-3 rounded-xl border-2 border-dashed border-lavender-300" aria-hidden />
          <div className="w-[88%]">{children}</div>
        </div>
      </div>
      <figcaption className="muted mt-4 max-w-xs text-center">{caption}</figcaption>
    </figure>
  );
}

export type PhotoInputsHandle = { openCameraPicker: () => void; openUpload: () => void };

/** Hidden file inputs. One uses capture so phones open the camera directly. */
export const PhotoInputs = forwardRef<
  PhotoInputsHandle,
  { onPicked: (canvas: HTMLCanvasElement) => void; onError: (message: string) => void; maxSide?: number }
>(function PhotoInputs({ onPicked, onError, maxSide = 1600 }, ref) {
  const cam = useRef<HTMLInputElement>(null);
  const up = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({
    openCameraPicker: () => cam.current?.click(),
    openUpload: () => up.current?.click(),
  }));

  async function onChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && file.type !== '') {
      onError('That file is not an image. Please choose a photo.');
      return;
    }
    try {
      const img = await loadImage(file);
      const canvas = toCanvas(img, maxSide);
      URL.revokeObjectURL(img.src);
      onPicked(canvas);
    } catch {
      onError('We could not open that photo. Please try a different image.');
    }
  }

  return (
    <>
      <input ref={cam} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={onChange} data-testid="camera-input" />
      <input ref={up} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={onChange} data-testid="upload-input" />
    </>
  );
});

const BOX_COLOURS: Record<string, string> = { glucose: '#3F7A50', ketone: '#A2384B', strip: '#6F5CB2' };

function boxColour(label: string) {
  const l = label.toLowerCase();
  if (l.includes('glucose')) return BOX_COLOURS.glucose;
  if (l.includes('ketone')) return BOX_COLOURS.ketone;
  return BOX_COLOURS.strip;
}

/** Image with detection boxes that draw in one after another. */
export function DetectionOverlay({ src, boxes, alt }: { src: string; boxes: Box[]; alt: string }) {
  const ordered = [...boxes].sort((a, b) => b.w * b.h - a.w * a.h);
  return (
    <div className="relative overflow-hidden rounded-3xl bg-ink/5">
      <img src={src} alt={alt} className="block h-auto w-full" />
      <div className="absolute inset-0">
        {ordered.map((b, i) => {
          const isStrip = b.label.toLowerCase().includes('strip');
          const colour = boxColour(b.label);
          return (
            <motion.div
              key={i}
              className="absolute rounded-md"
              style={{
                left: `${b.x * 100}%`,
                top: `${b.y * 100}%`,
                width: `${b.w * 100}%`,
                height: `${b.h * 100}%`,
                border: `2px ${isStrip ? 'dashed' : 'solid'} ${colour}`,
                boxShadow: isStrip ? undefined : `0 0 0 3px rgba(255,255,255,0.7)`,
              }}
              initial={{ opacity: 0, scale: 1.3 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.25 + i * 0.18, ease }}
            >
              {!isStrip && (
                <span
                  className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold capitalize text-white"
                  style={{ backgroundColor: colour }}
                >
                  {b.label.toLowerCase()}
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/** Animated sweep shown over the photo while analysing. */
export function ScanningOverlay({ src, steps, current }: { src: string; steps: string[]; current: number }) {
  return (
    <div className="relative overflow-hidden rounded-3xl" aria-live="polite" aria-busy="true">
      <img src={src} alt="Your photo being analysed" className="block w-full opacity-80" />
      <div className="absolute inset-0 bg-lavender-600/10" aria-hidden />
      <div className="scan-sweep absolute inset-x-0 top-0 h-full" aria-hidden>
        <div className="h-24 w-full bg-gradient-to-b from-transparent via-lavender-400/35 to-transparent" />
        <div className="h-0.5 w-full bg-lavender-500 shadow-[0_0_16px_4px_rgba(139,121,201,0.6)]" />
      </div>
      <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/90 p-4 backdrop-blur">
        <ul className="flex flex-col gap-2">
          {steps.map((s, i) => (
            <li key={s} className={`flex items-center gap-2 text-sm ${i <= current ? 'text-ink' : 'text-ink-4'}`}>
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full ${i < current ? 'bg-lavender-600 text-white' : i === current ? 'bg-lavender-100' : 'bg-line/60'}`}
              >
                {i < current ? <Check size={12} strokeWidth={3} aria-hidden /> : i === current ? <span className="h-2 w-2 animate-pulse rounded-full bg-lavender-600" /> : null}
              </span>
              {s}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function QualityList({ issues }: { issues: string[] }) {
  const checks = [
    { key: 'dark', ok: 'Lighting looks good', bad: 'Too dark' },
    { key: 'bright', ok: 'No strong glare', bad: 'Washed out or glare' },
    { key: 'blur', ok: 'Photo looks sharp', bad: 'Looks blurry' },
  ];
  return (
    <ul className="grid gap-2 sm:grid-cols-3">
      {checks.map((c) => {
        const bad = issues.includes(c.key);
        return (
          <li
            key={c.key}
            className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold ${bad ? 'bg-amber-50 text-amber-700' : 'bg-sage-50 text-sage-700'}`}
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded-full ${bad ? 'bg-amber-100' : 'bg-sage-100'}`}>
              {bad ? '!' : <Check size={12} strokeWidth={3} aria-hidden />}
            </span>
            {bad ? c.bad : c.ok}
          </li>
        );
      })}
    </ul>
  );
}
