import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { animate, AnimatePresence, motion, useMotionValue } from 'motion/react';
import { ArrowRight, Camera, ClipboardPen, Hand, Info, Maximize2, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { ILLUSTRATIVE_SCALES, PARAM_BY_KEY, STRIP_ORDER, meaningFor, type UrineParamKey } from '../lib/urine';
import { categoryFor, OVULATION_INFO, PEAK_AT, RISING_AT } from '../lib/ovulation';
import { Segmented, ToneBadge } from './ui';

type Mode = 'urine' | 'ovulation';
type Line = 'C' | 'T';
const ease = [0.22, 1, 0.36, 1] as const;

// Typical resting colours shown on the illustrated strip (mostly the first chart colour).
const RESTING_INDEX: Partial<Record<UrineParamKey, number>> = { ph: 2, sg: 3 };
const STRIP_W = { urine: 520, ovulation: 480 };
const STRIP_H = { urine: 76, ovulation: 104 };
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 2.4;

/** Handles drag, rotation, zoom and keyboard movement for one strip. */
function useStage(mode: Mode) {
  const stageRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const [rotate, setRotate] = useState(mode === 'urine' ? -8 : 6);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(1);
  const dragging = useRef(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setFit(Math.min(1, (e.contentRect.width - 48) / STRIP_W[mode])));
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);

  const reset = () => {
    animate(x, 0, { duration: 0.5, ease });
    animate(y, 0, { duration: 0.5, ease });
    setRotate(0);
    setZoom(1);
  };
  const zoomBy = (d: number) => setZoom((z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, +(z + d).toFixed(2))));
  const rotateBy = (d: number) => setRotate((r) => r + d);

  function onKeyDown(e: KeyboardEvent) {
    const step = e.shiftKey ? 40 : 12;
    const map: Record<string, () => void> = {
      ArrowLeft: () => x.set(x.get() - step),
      ArrowRight: () => x.set(x.get() + step),
      ArrowUp: () => y.set(y.get() - step),
      ArrowDown: () => y.set(y.get() + step),
      r: () => rotateBy(15),
      R: () => rotateBy(-15),
      '+': () => zoomBy(0.2),
      '=': () => zoomBy(0.2),
      '-': () => zoomBy(-0.2),
      '0': reset,
    };
    if (e.target !== e.currentTarget || !map[e.key]) return;
    e.preventDefault();
    map[e.key]();
  }

  return { stageRef, x, y, rotate, zoom, fit, dragging, reset, zoomBy, rotateBy, onKeyDown };
}

function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-10 w-10 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-lavender-100 hover:text-lavender-700 active:scale-95"
    >
      {children}
    </button>
  );
}

function Stage({
  mode,
  children,
  label,
}: {
  mode: Mode;
  label: string;
  children: (dragging: React.MutableRefObject<boolean>) => ReactNode;
}) {
  const s = useStage(mode);
  return (
    <div className="flex flex-col gap-3">
      <div
        ref={s.stageRef}
        className="relative h-[300px] overflow-clip rounded-3xl border border-line/80 bg-[radial-gradient(circle,#E3DDF2_1px,transparent_1.2px)] bg-[length:18px_18px] sm:h-[380px]"
        style={{ backgroundColor: '#FBFAFE' }}
      >
        <div className="pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-ink-3 shadow-soft backdrop-blur">
          <Hand size={13} aria-hidden /> Drag to move · tap to explore
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            drag
            dragConstraints={s.stageRef}
            dragElastic={0.12}
            dragMomentum={false}
            onDragStart={() => (s.dragging.current = true)}
            onDragEnd={() => setTimeout(() => (s.dragging.current = false), 0)}
            // The draggable box matches the strip's visible size so it stays inside the stage.
            style={{ x: s.x, y: s.y, width: STRIP_W[mode] * s.fit * s.zoom, height: STRIP_H[mode] * s.fit * s.zoom }}
            className="relative cursor-grab touch-none rounded-2xl active:cursor-grabbing"
            tabIndex={0}
            role="group"
            aria-label={`${label}. Drag or use arrow keys to move, R to rotate, plus and minus to zoom, 0 to reset.`}
            onKeyDown={s.onKeyDown}
            data-testid={`${mode}-strip`}
          >
            <motion.div
              className="absolute left-1/2 top-1/2 flex items-center justify-center"
              style={{ width: STRIP_W[mode], height: STRIP_H[mode], marginLeft: -STRIP_W[mode] / 2, marginTop: -STRIP_H[mode] / 2 }}
              animate={{ rotate: s.rotate, scale: s.fit * s.zoom }}
              transition={{ type: 'spring', stiffness: 220, damping: 26 }}
              initial={{ rotate: 0, scale: s.fit * 0.8, opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
            >
              {children(s.dragging)}
            </motion.div>
          </motion.div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1 rounded-full border border-line bg-white p-1 shadow-soft sm:self-center" role="toolbar" aria-label="Strip controls">
        <ControlButton label="Rotate left" onClick={() => s.rotateBy(-15)}>
          <RotateCcw size={18} aria-hidden />
        </ControlButton>
        <ControlButton label="Rotate right" onClick={() => s.rotateBy(15)}>
          <RotateCw size={18} aria-hidden />
        </ControlButton>
        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        <ControlButton label="Zoom out" onClick={() => s.zoomBy(-0.2)}>
          <ZoomOut size={18} aria-hidden />
        </ControlButton>
        <span className="w-12 text-center text-xs font-semibold tabular-nums text-ink-2" aria-live="polite">
          {Math.round(s.zoom * 100)}%
        </span>
        <ControlButton label="Zoom in" onClick={() => s.zoomBy(0.2)}>
          <ZoomIn size={18} aria-hidden />
        </ControlButton>
        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        <ControlButton label="Reset position" onClick={s.reset}>
          <Maximize2 size={16} aria-hidden />
        </ControlButton>
      </div>
    </div>
  );
}

/* ---------- Urine ---------- */

function UrineStrip({
  selected,
  onSelect,
  dragging,
}: {
  selected: UrineParamKey | null;
  onSelect: (k: UrineParamKey) => void;
  dragging: React.MutableRefObject<boolean>;
}) {
  return (
    <div
      className="flex items-center rounded-xl border border-[#E7E3F1] bg-gradient-to-b from-white to-[#F3F0FA] py-2.5 pl-3 pr-3 shadow-[0_14px_30px_-12px_rgba(70,58,115,0.35)]"
      style={{ width: STRIP_W.urine }}
    >
      <div className="mr-3 flex h-8 w-20 shrink-0 items-center justify-center rounded-md bg-lavender-100 text-[9px] font-bold tracking-[0.2em] text-lavender-600">
        HOLD
      </div>
      <div className="flex flex-1 justify-between">
        {STRIP_ORDER.map((key) => {
          const p = PARAM_BY_KEY[key];
          const colour = ILLUSTRATIVE_SCALES[key][RESTING_INDEX[key] ?? 0];
          const active = selected === key;
          return (
            <motion.button
              key={key}
              type="button"
              aria-label={`${p.name} pad`}
              aria-pressed={active}
              onClick={() => !dragging.current && onSelect(key)}
              onPointerDownCapture={(e) => e.stopPropagation()}
              className="relative h-9 w-[30px] rounded-[5px] outline-offset-4"
              style={{ backgroundColor: colour, boxShadow: 'inset 0 -2px 0 rgba(0,0,0,0.06)' }}
              whileHover={{ y: -3 }}
              animate={active ? { y: -6, scale: 1.12 } : { y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            >
              {active && (
                <motion.span
                  layoutId="pad-ring"
                  className="absolute -inset-1.5 rounded-lg border-2 border-lavender-600"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                />
              )}
              <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[8px] font-bold text-ink-3">{p.short}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function UrinePanel({ selected, onSelect }: { selected: UrineParamKey | null; onSelect: (k: UrineParamKey) => void }) {
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => setLevel(null), [selected]);

  if (!selected) {
    return (
      <motion.div key="intro" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="flex flex-col gap-4">
        <h3 className="h3">10 pads, 10 measurements</h3>
        <p className="muted">Tap a pad on the strip, or choose one below, to see what it measures and an illustrative colour scale.</p>
        <div className="flex flex-wrap gap-1.5">
          {STRIP_ORDER.map((k) => (
            <button key={k} type="button" className="chip" onClick={() => onSelect(k)}>
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: ILLUSTRATIVE_SCALES[k][RESTING_INDEX[k] ?? 0] }} aria-hidden />
              {PARAM_BY_KEY[k].name}
            </button>
          ))}
        </div>
      </motion.div>
    );
  }

  const p = PARAM_BY_KEY[selected];
  const scale = ILLUSTRATIVE_SCALES[selected];
  const chosen = level !== null ? p.levels[level] : null;
  return (
    <motion.div key={selected} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.3, ease }} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-lg px-2 py-1 text-xs font-bold" style={{ backgroundColor: scale[RESTING_INDEX[selected] ?? 0] }}>
          {p.short}
        </span>
        <h3 className="h3">{p.name}</h3>
      </div>
      <p className="text-sm leading-relaxed text-ink-2">{p.what}</p>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-lavender-700">
        {p.camera ? <Camera size={14} aria-hidden /> : <ClipboardPen size={14} aria-hidden />}
        {p.camera ? 'Read by the Lumenova camera scan' : 'Not read by the camera yet. You can enter it manually.'}
      </p>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-4">Illustrative colour scale</p>
        <div className="mt-2 flex gap-1.5" role="radiogroup" aria-label={`${p.name} illustrative scale`}>
          {scale.map((c, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={level === i}
              aria-label={p.levels[i].label}
              onClick={() => setLevel(i)}
              className="group flex min-w-0 flex-1 flex-col items-center gap-1"
            >
              <motion.span
                className={`h-9 w-full rounded-lg ${level === i ? 'ring-2 ring-lavender-600 ring-offset-2' : ''}`}
                style={{ backgroundColor: c }}
                whileHover={{ y: -2 }}
              />
              <span className={`truncate text-[10px] ${level === i ? 'font-bold text-ink' : 'text-ink-3'}`}>
                {p.levels[i].label.replace(' (normal)', '')}
              </span>
            </button>
          ))}
        </div>
      </div>
      <AnimatePresence mode="wait">
        {chosen ? (
          <motion.div key={chosen.label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl bg-lavender-50 p-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{chosen.label}</span>
              <ToneBadge tone={chosen.tone} />
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">{meaningFor(selected, chosen.tone)}</p>
          </motion.div>
        ) : (
          <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-xs text-ink-3">
            Tap a colour to learn what that level generally means.
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ---------- Ovulation ---------- */

function OvulationStrip({
  selected,
  onSelect,
  tLevel,
  dragging,
}: {
  selected: Line | null;
  onSelect: (l: Line) => void;
  tLevel: number;
  dragging: React.MutableRefObject<boolean>;
}) {
  const line = (l: Line, opacity: number) => {
    const active = selected === l;
    return (
      <div className="flex flex-col items-center gap-1.5">
        <motion.button
          type="button"
          aria-label={l === 'C' ? 'Control line' : 'Test line'}
          aria-pressed={active}
          onClick={() => !dragging.current && onSelect(l)}
          onPointerDownCapture={(e) => e.stopPropagation()}
          className="relative flex h-14 w-8 items-center justify-center rounded-md outline-offset-4"
          whileHover={{ scale: 1.08 }}
        >
          <motion.span className="h-12 w-2 rounded-sm" style={{ backgroundColor: '#B04A7A' }} animate={{ opacity }} transition={{ duration: 0.4 }} />
          {active && <motion.span layoutId="line-ring" className="absolute inset-0 rounded-md border-2 border-lavender-600" />}
        </motion.button>
        <span className="text-xs font-bold text-ink-3">{l}</span>
      </div>
    );
  };
  return (
    <div
      className="flex items-center gap-5 rounded-full border border-[#E7E3F1] bg-gradient-to-b from-white to-[#F3F0FA] px-7 py-4 shadow-[0_14px_30px_-12px_rgba(70,58,115,0.35)]"
      style={{ width: STRIP_W.ovulation }}
    >
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-lavender-100" aria-hidden>
        <div className="h-6 w-6 rounded-full bg-lavender-200" />
      </div>
      <span className="text-[9px] font-bold tracking-[0.2em] text-ink-4" aria-hidden>
        S
      </span>
      <div className="flex flex-1 items-center justify-around rounded-full border border-line bg-[#FDFCFF] px-4 py-1">
        {line('T', Math.max(0.06, Math.min(1, tLevel * 0.85)))}
        {line('C', 0.85)}
      </div>
      <div className="h-4 w-12 shrink-0 rounded-full bg-sage-100" aria-hidden />
    </div>
  );
}

function OvulationPanel({ selected, tLevel, setTLevel, onSelect }: { selected: Line | null; tLevel: number; setTLevel: (v: number) => void; onSelect: (l: Line) => void }) {
  const cat = categoryFor(tLevel);
  return (
    <div className="flex flex-col gap-4">
      <AnimatePresence mode="wait">
        <motion.div key={selected ?? 'intro'} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.3, ease }} className="flex flex-col gap-3">
          {selected === 'C' ? (
            <>
              <h3 className="h3">Control line (C)</h3>
              <p className="text-sm leading-relaxed text-ink-2">
                The control line shows the test has worked. It should always appear. If there is no C line, the result is
                not valid and the kit leaflet usually advises using a new test.
              </p>
            </>
          ) : selected === 'T' ? (
            <>
              <h3 className="h3">Test line (T)</h3>
              <p className="text-sm leading-relaxed text-ink-2">
                The test line reacts to luteinising hormone (LH). It is usually faint, and becomes as dark as or darker than
                the control line during the LH surge that often comes one to two days before ovulation.
              </p>
            </>
          ) : (
            <>
              <h3 className="h3">Two lines, one comparison</h3>
              <p className="text-sm leading-relaxed text-ink-2">
                An ovulation test (OPK) has a control line and a test line. Tap each line to learn what it shows.
              </p>
              <div className="flex gap-2">
                <button type="button" className="chip" onClick={() => onSelect('C')}>Control line</button>
                <button type="button" className="chip" onClick={() => onSelect('T')}>Test line</button>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="rounded-2xl bg-lavender-50 p-4">
        <label htmlFor="t-demo" className="text-xs font-semibold uppercase tracking-wider text-ink-4">
          Try it: test line darkness
        </label>
        <input
          id="t-demo"
          type="range"
          min={0.1}
          max={1.4}
          step={0.05}
          value={tLevel}
          onChange={(e) => setTLevel(Number(e.target.value))}
          className="mt-3 w-full accent-lavender-600"
          aria-valuetext={`T compared with C ${tLevel.toFixed(2)}, ${cat}`}
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-sm">
            T/C <span className="font-semibold tabular-nums">{tLevel.toFixed(2)}</span>
          </span>
          <ToneBadge tone={OVULATION_INFO[cat].tone} label={cat} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[10px] text-ink-3">
          {(['Low', 'Rising', 'Peak'] as const).map((c, i) => (
            <div key={c} className={`rounded-xl px-1 py-2 ${cat === c ? 'bg-white font-semibold text-ink shadow-soft' : ''}`}>
              <div className="mx-auto flex h-6 w-10 items-center justify-center gap-2 rounded bg-white/80">
                <span className="h-5 w-1 rounded-sm bg-[#B04A7A]" style={{ opacity: [0.25, 0.65, 0.95][i] }} />
                <span className="h-5 w-1 rounded-sm bg-[#B04A7A]" style={{ opacity: 0.85 }} />
              </div>
              <div className="mt-1">{c}</div>
              <div>{['below ' + RISING_AT, `${RISING_AT} to ${PEAK_AT}`, `${PEAK_AT}+`][i]}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Explorer ---------- */

export function StripExplorer() {
  const [mode, setMode] = useState<Mode>('urine');
  const [pad, setPad] = useState<UrineParamKey | null>(null);
  const [line, setLine] = useState<Line | null>(null);
  const [tLevel, setTLevel] = useState(0.55);

  return (
    <div className="card overflow-hidden p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          label="Choose a strip to explore"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'urine', label: 'Urine strip' },
            { value: 'ovulation', label: 'Ovulation strip' },
          ]}
        />
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
          <Info size={14} aria-hidden /> Learning illustration · not a medical test
        </p>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease }}
          className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:gap-10"
        >
          {mode === 'urine' ? (
            <>
              <Stage mode="urine" label="Urine test strip illustration with 10 pads">
                {(dragging) => <UrineStrip selected={pad} onSelect={setPad} dragging={dragging} />}
              </Stage>
              <div className="flex flex-col justify-between gap-6" aria-live="polite">
                <AnimatePresence mode="wait">
                  <UrinePanel selected={pad} onSelect={setPad} />
                </AnimatePresence>
                <Link to="/scan/urine" className="btn btn-primary self-start">
                  Explore Urine Analysis <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            </>
          ) : (
            <>
              <Stage mode="ovulation" label="Ovulation test strip illustration with test and control lines">
                {(dragging) => <OvulationStrip selected={line} onSelect={setLine} tLevel={tLevel} dragging={dragging} />}
              </Stage>
              <div className="flex flex-col justify-between gap-6" aria-live="polite">
                <OvulationPanel selected={line} tLevel={tLevel} setTLevel={setTLevel} onSelect={setLine} />
                <Link to="/scan/ovulation" className="btn btn-primary self-start">
                  Explore Ovulation Analysis <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <p className="mt-6 rounded-2xl bg-sage-50 px-4 py-3 text-xs leading-relaxed text-ink-2">
        This is an interactive illustration for learning. Colours are illustrative and not taken from any specific kit, and
        nothing here reads a real strip or gives a result. To check your own strip, use the scan, and always follow your kit
        instructions.
      </p>
    </div>
  );
}
