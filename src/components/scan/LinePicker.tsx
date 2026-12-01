import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { motion } from 'motion/react';

export type Point = { x: number; y: number }; // fractions of the image
export type Marks = { c?: Point; t?: Point };

const clamp = (v: number) => Math.min(1, Math.max(0, v));

function Handle({
  label,
  p,
  colour,
  onMove,
  container,
}: {
  label: 'C' | 'T';
  p: Point;
  colour: string;
  onMove: (p: Point) => void;
  container: React.RefObject<HTMLDivElement>;
}) {
  const dragging = useRef(false);

  const toPoint = (e: PointerEvent) => {
    const r = container.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
  };

  function onKey(e: KeyboardEvent) {
    const step = e.shiftKey ? 0.02 : 0.004;
    const d: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (!d[e.key]) return;
    e.preventDefault();
    onMove({ x: clamp(p.x + d[e.key][0]), y: clamp(p.y + d[e.key][1]) });
  }

  return (
    <motion.button
      type="button"
      aria-label={`${label === 'C' ? 'Control' : 'Test'} line marker. Drag, or use arrow keys to adjust.`}
      className="absolute z-10 flex h-11 w-11 touch-none items-center justify-center rounded-full"
      style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, x: '-50%', y: '-50%' }}
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragging.current = true;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => dragging.current && onMove(toPoint(e))}
      onPointerUp={() => (dragging.current = false)}
      onKeyDown={onKey}
    >
      <span className="absolute h-4 w-4 rounded-sm border-2 border-white" style={{ boxShadow: `0 0 0 2px ${colour}` }} aria-hidden />
      <span
        className="absolute -top-6 rounded-full px-2 py-0.5 text-[11px] font-bold text-white shadow"
        style={{ backgroundColor: colour }}
        aria-hidden
      >
        {label}
      </span>
    </motion.button>
  );
}

export function LinePicker({ src, marks, onChange }: { src: string; marks: Marks; onChange: (m: Marks) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  function onTap(e: PointerEvent<HTMLDivElement>) {
    if (marks.c && marks.t) return;
    const r = ref.current!.getBoundingClientRect();
    const p = { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
    onChange(marks.c ? { ...marks, t: p } : { c: p });
  }

  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-soft">
      <div className="relative mx-auto w-fit">
        <div ref={ref} className={`relative ${marks.c && marks.t ? '' : 'cursor-crosshair'}`} onPointerDown={onTap} data-testid="line-picker">
          <img src={src} alt="Your ovulation strip. Tap the C line, then the T line." className="block max-h-[65vh] w-auto max-w-full select-none" draggable={false} />
          {marks.c && <Handle label="C" p={marks.c} colour="#6F5CB2" container={ref} onMove={(c) => onChange({ ...marks, c })} />}
          {marks.t && <Handle label="T" p={marks.t} colour="#A2384B" container={ref} onMove={(t) => onChange({ ...marks, t })} />}
        </div>
      </div>
    </div>
  );
}
