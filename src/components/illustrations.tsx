import { useId } from 'react';

const URINE_PADS = ['#F3E7B8', '#E7D9A3', '#F4C9A6', '#E9C46A', '#F2D8C9', '#9DD4C9', '#F1E6D8', '#E8DCC4', '#D4D9A7', '#7FCBC4'];

/** A horizontal multi pad urine reagent strip. */
export function UrineStripArt({
  className = '',
  highlight = true,
  title = 'Urine test strip',
}: {
  className?: string;
  highlight?: boolean;
  title?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const padW = 22;
  const gap = 10;
  const start = 92;
  return (
    <svg viewBox="0 0 440 64" className={className} role="img" aria-label={title} overflow="visible">
      <defs>
        <linearGradient id={`strip-shade-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F1EEF8" />
        </linearGradient>
        <filter id={`strip-shadow-${uid}`} x="-10%" y="-40%" width="120%" height="180%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#463A73" floodOpacity="0.16" />
        </filter>
      </defs>
      <rect x="6" y="14" width="428" height="36" rx="8" fill={`url(#strip-shade-${uid})`} stroke="#E7E3F1" filter={`url(#strip-shadow-${uid})`} />
      <rect x="16" y="22" width="58" height="20" rx="5" fill="#EAE5F7" />
      {URINE_PADS.map((c, i) => {
        const x = start + i * (padW + gap);
        // Glucose is the last pad and ketone the fifth on this illustration.
        const isTarget = highlight && (i === 9 || i === 4);
        return (
          <g key={i}>
            <rect x={x} y="21" width={padW} height="22" rx="4" fill={c} />
            {isTarget && (
              <rect x={x - 4} y="17" width={padW + 8} height="30" rx="7" fill="none" stroke="#8B79C9" strokeWidth="2" strokeDasharray="4 3" />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** An ovulation (LH) test cassette with control and test lines. */
export function OvulationStripArt({
  className = '',
  tDarkness = 0.75,
  title = 'Ovulation test strip',
}: {
  className?: string;
  tDarkness?: number;
  title?: string;
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 440 96" className={className} role="img" aria-label={title} overflow="visible">
      <defs>
        <linearGradient id={`cassette-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F3F0FA" />
        </linearGradient>
        <filter id={`cas-shadow-${uid}`} x="-10%" y="-30%" width="120%" height="160%">
          <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#463A73" floodOpacity="0.16" />
        </filter>
      </defs>
      <rect x="8" y="12" width="424" height="72" rx="36" fill={`url(#cassette-${uid})`} stroke="#E7E3F1" filter={`url(#cas-shadow-${uid})`} />
      <circle cx="74" cy="48" r="16" fill="#EAE5F7" />
      <circle cx="74" cy="48" r="8" fill="#D8CFF0" />
      <rect x="150" y="32" width="190" height="32" rx="16" fill="#FBFAFE" stroke="#E7E3F1" />
      <rect x="214" y="35" width="7" height="26" rx="2" fill="#B04A7A" opacity={tDarkness} />
      <rect x="276" y="35" width="7" height="26" rx="2" fill="#B04A7A" opacity="0.92" />
      <text x="217.5" y="78" textAnchor="middle" fontSize="11" fontWeight="700" fill="#6E7773">T</text>
      <text x="279.5" y="78" textAnchor="middle" fontSize="11" fontWeight="700" fill="#6E7773">C</text>
      <rect x="364" y="40" width="44" height="16" rx="8" fill="#DCEBDD" />
    </svg>
  );
}
