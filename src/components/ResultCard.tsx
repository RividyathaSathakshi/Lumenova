import type { PadResult } from '../lib/history';
import { PALETTES } from '../lib/colour';
import { StatusBadge } from './StatusBadge';

const LABEL = { glucose: 'Glucose', ketone: 'Ketones' } as const;

export function ResultCard({ pad, delay = 0 }: { pad: PadResult; delay?: number }) {
  return (
    <article className="card p-6 animate-fade-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="caption-2 text-ink-3">{LABEL[pad.kind]}</p>
          <p className="heading-4 mt-1">{pad.level}</p>
        </div>
        <StatusBadge status={pad.status} />
      </div>
      <p className="body-5 mt-3 text-ink-2">{pad.meaning}</p>

      <div className="mt-6 flex items-center gap-3">
        <div className="flex flex-col items-center gap-1">
          <span
            className="h-8 w-8 rounded-lg border border-line"
            style={{ backgroundColor: pad.sampleHex }}
            title="Colour measured from your photo"
          />
          <span className="caption-4 text-ink-3">Yours</span>
        </div>
        <div className="flex flex-1 gap-1" role="list" aria-label={`${LABEL[pad.kind]} colour chart`}>
          {PALETTES[pad.kind].map((sw) => {
            const active = sw.level === pad.level;
            return (
              <div key={sw.level} role="listitem" className="flex flex-1 flex-col items-center gap-1">
                <span
                  className={`h-8 w-full rounded-lg ${active ? 'ring-2 ring-ink ring-offset-2' : ''}`}
                  style={{ backgroundColor: sw.hex }}
                />
                <span className={`caption-4 ${active ? 'font-bold text-ink' : 'text-ink-3'}`}>
                  {sw.level === 'Negative' ? 'Neg' : sw.level}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="caption-3 mt-4 text-ink-3">
        Detection confidence {Math.round(pad.confidence * 100)}%
      </p>
    </article>
  );
}

export function ResultCardSkeleton() {
  return (
    <div className="card p-6" aria-hidden>
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <div className="skeleton h-3 w-16" />
          <div className="skeleton h-8 w-24" />
        </div>
        <div className="skeleton h-6 w-20 rounded-full" />
      </div>
      <div className="skeleton mt-4 h-4 w-full" />
      <div className="mt-6 flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton h-8 flex-1 rounded-lg" />
        ))}
      </div>
    </div>
  );
}
