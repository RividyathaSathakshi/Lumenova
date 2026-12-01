import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, ClockCounterClockwise, Trash } from '@phosphor-icons/react';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { Disclaimer } from '../components/Disclaimer';
import { clearHistory, deleteScan, loadHistory, type ScanRecord } from '../lib/history';

const LABEL = { glucose: 'Glucose', ketone: 'Ketones' } as const;

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="card flex gap-4 p-4">
          <div className="skeleton h-16 w-16 shrink-0" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-6 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function History() {
  const [items, setItems] = useState<ScanRecord[] | null>(null);

  useEffect(() => {
    setItems(loadHistory());
  }, []);

  function remove(id: string) {
    deleteScan(id);
    setItems(loadHistory());
  }

  function removeAll() {
    clearHistory();
    setItems([]);
  }

  return (
    <div className="mx-auto max-w-hero px-4 pb-20 pt-24">
      <PageHeader eyebrow="History" title="Your past scans">
        Saved only on this phone. Nobody else can see them.
      </PageHeader>

      <div className="mt-8">
        {items === null && <HistorySkeleton />}

        {items?.length === 0 && (
          <div className="card flex flex-col items-center gap-6 p-8 text-center animate-fade-up">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-surface-2">
              <ClockCounterClockwise size={32} weight="bold" aria-hidden />
            </span>
            <div>
              <p className="title-2">No scans yet</p>
              <p className="body-5 mt-1 text-ink-3">Your results will appear here after your first scan.</p>
            </div>
            <Link to="/scan" className="btn btn-primary">
              <Camera size={20} weight="bold" aria-hidden />
              Scan your first strip
            </Link>
          </div>
        )}

        {items && items.length > 0 && (
          <div className="flex flex-col gap-4">
            <ul className="flex flex-col gap-4">
              {items.map((r, i) => (
                <li
                  key={r.id}
                  className="card flex gap-4 p-4 animate-fade-up"
                  style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                >
                  {r.thumbnail ? (
                    <img src={r.thumbnail} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                  ) : (
                    <div className="h-16 w-16 shrink-0 rounded-2xl bg-surface-2" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="caption-1 text-ink-3">{formatDate(r.createdAt)}</p>
                      <button
                        type="button"
                        className="btn btn-ghost -mr-2 -mt-2 p-2"
                        onClick={() => remove(r.id)}
                        aria-label={`Delete scan from ${formatDate(r.createdAt)}`}
                      >
                        <Trash size={18} weight="bold" aria-hidden />
                      </button>
                    </div>
                    <div className="mt-1 flex flex-col gap-2">
                      {r.pads.map((p) => (
                        <div key={p.kind} className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <span className="h-4 w-4 rounded" style={{ backgroundColor: p.sampleHex }} aria-hidden />
                            <span className="title-5">{LABEL[p.kind]}</span>
                            <span className="body-5 text-ink-2">{p.level}</span>
                          </span>
                          <StatusBadge status={p.status} />
                        </div>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <Disclaimer />
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link to="/scan" className="btn btn-primary flex-1">
                <Camera size={20} weight="bold" aria-hidden />
                New scan
              </Link>
              <button type="button" className="btn btn-secondary" onClick={removeAll}>
                <Trash size={20} weight="bold" aria-hidden />
                Clear history
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
