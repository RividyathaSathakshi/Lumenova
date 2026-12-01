import { useId } from 'react';
import { Link } from 'react-router-dom';

export function LogoMark({ size = 32 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id={`lm-g-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A391D6" />
          <stop offset="1" stopColor="#6F5CB2" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill={`url(#lm-g-${id})`} />
      <rect x="13" y="5" width="6" height="22" rx="3" fill="#fff" />
      <rect x="13" y="10" width="6" height="3.5" fill="#DCEBDD" />
      <rect x="13" y="16" width="6" height="3.5" fill="#D8CFF0" />
    </svg>
  );
}

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 rounded-full" aria-label="Lumenova home">
      <LogoMark />
      <span className="text-sm font-bold tracking-[0.2em] text-ink">LUMENOVA</span>
    </Link>
  );
}
