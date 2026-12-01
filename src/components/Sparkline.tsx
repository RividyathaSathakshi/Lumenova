import { useId } from 'react';
import { motion } from 'motion/react';

/** Tiny line chart. Values are plotted in order; nulls are skipped. */
export function Sparkline({
  values,
  min,
  max,
  className = '',
  label,
}: {
  values: number[];
  min: number;
  max: number;
  className?: string;
  label: string;
}) {
  const uid = useId().replace(/:/g, '');
  const w = 240;
  const h = 64;
  const pad = 6;
  if (values.length < 2) return null;
  const span = max - min || 1;
  const pts = values.map((v, i) => [
    pad + (i * (w - pad * 2)) / (values.length - 1),
    h - pad - ((Math.min(max, Math.max(min, v)) - min) / span) * (h - pad * 2),
  ]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${d} L${pts[pts.length - 1][0]},${h} L${pts[0][0]},${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} role="img" aria-label={label} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`spark-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8B79C9" stopOpacity="0.25" />
          <stop offset="1" stopColor="#8B79C9" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-fill-${uid})`} />
      <motion.path
        d={d}
        fill="none"
        stroke="#6F5CB2"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="4" fill="#6F5CB2" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
