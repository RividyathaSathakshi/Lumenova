import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Droplets, FlaskConical, Pencil, Plus } from 'lucide-react';
import { Notice, PageHeader, Pill } from '../components/ui';
import { EntryForm } from '../components/EntryForm';
import { useRecords, type LumenovaRecord } from '../lib/records';
import {
  addDays,
  daysBetween,
  entrySummary,
  fromDay,
  KIND_LABEL,
  toDay,
  today,
  useJournal,
  type Day,
  type EntryKind,
  type JournalEntry,
} from '../lib/journal';
import { estimateCycle } from '../lib/cycle';
import { recordSummary, recordTitle } from '../lib/summary';
import { formatDate } from '../lib/format';

const ALL_KINDS: EntryKind[] = ['period', 'symptom', 'note', 'sleep', 'hydration', 'mood', 'activity'];
const LIFESTYLE = new Set<EntryKind>(['sleep', 'hydration', 'mood', 'activity']);

const DOT = {
  urine: '#3F7A50',
  ovulation: '#6F5CB2',
  symptom: '#B0761F',
  lifestyle: '#5B8DB8',
  note: '#6E7773',
};

const LEGEND: { label: string; swatch: React.ReactNode }[] = [
  { label: 'Period', swatch: <span className="h-3 w-3 rounded bg-rose-100 ring-1 ring-rose-700/40" /> },
  { label: 'Estimated period', swatch: <span className="h-3 w-3 rounded border border-dashed border-rose-700" /> },
  { label: 'Estimated fertile window', swatch: <span className="h-3 w-3 rounded bg-lavender-100" /> },
  { label: 'Estimated ovulation', swatch: <span className="h-3 w-3 rounded-full border-2 border-dashed border-lavender-600" /> },
  { label: 'Urine test', swatch: <span className="h-2.5 w-2.5 rounded-full" style={{ background: DOT.urine }} /> },
  { label: 'Ovulation test', swatch: <span className="h-2.5 w-2.5 rounded-full" style={{ background: DOT.ovulation }} /> },
  { label: 'Symptoms', swatch: <span className="h-2.5 w-2.5 rounded-full" style={{ background: DOT.symptom }} /> },
  { label: 'Lifestyle log', swatch: <span className="h-2.5 w-2.5 rounded-full" style={{ background: DOT.lifestyle }} /> },
  { label: 'Note', swatch: <span className="h-2.5 w-2.5 rounded-full" style={{ background: DOT.note }} /> },
];

function monthGrid(year: number, month: number): Day[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday first
  const start = toDay(new Date(year, month, 1 - offset));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export default function Calendar() {
  const records = useRecords();
  const entries = useJournal();
  const now = new Date();
  const [view, setView] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selected, setSelected] = useState<Day>(today());
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [dir, setDir] = useState(0);

  const estimate = useMemo(() => estimateCycle(entries), [entries]);
  const grid = useMemo(() => monthGrid(view.y, view.m), [view]);

  const byDay = useMemo(() => {
    const map = new Map<Day, { entries: JournalEntry[]; records: LumenovaRecord[] }>();
    const get = (d: Day) => map.get(d) ?? (map.set(d, { entries: [], records: [] }), map.get(d)!);
    entries.forEach((e) => get(e.date).entries.push(e));
    records.forEach((r) => get(toDay(new Date(r.createdAt))).records.push(r));
    return map;
  }, [entries, records]);

  // Estimates are only drawn for the coming cycle, from today onwards.
  const est = (d: Day) => {
    if (!estimate || d < today()) return { period: false, fertile: false, ovulation: false };
    const p = daysBetween(estimate.nextPeriod, d);
    return {
      period: p >= 0 && p < 5,
      fertile: d >= estimate.fertileStart && d <= estimate.fertileEnd,
      ovulation: d === estimate.ovulation,
    };
  };

  function shift(n: number) {
    setDir(n);
    setView((v) => {
      const d = new Date(v.y, v.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  const day = byDay.get(selected) ?? { entries: [], records: [] };
  const selEst = est(selected);
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(view.y, view.m, 1));
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(2024, 0, 1 + i)));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Health Calendar" title="Your month at a glance">
        Periods, tests, symptoms, lifestyle logs and notes in one place. Predictions are always marked as estimates.
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="card card-pad" aria-label="Calendar">
          <div className="flex items-center justify-between gap-2">
            <h2 className="h3" aria-live="polite">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Previous month" onClick={() => shift(-1)}>
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setView({ y: now.getFullYear(), m: now.getMonth() });
                  setSelected(today());
                }}
              >
                Today
              </button>
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Next month" onClick={() => shift(1)}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-4">
            {weekdays.map((w) => (
              <div key={w} className="py-2">{w}</div>
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={`${view.y}-${view.m}`}
              role="group"
              aria-label={`Days in ${monthLabel}`}
              className="grid grid-cols-7 gap-1"
              initial={{ opacity: 0, x: dir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -24 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              {grid.map((d) => {
                const info = byDay.get(d);
                const inMonth = fromDay(d).getMonth() === view.m;
                const period = info?.entries.some((e) => e.kind === 'period');
                const e = est(d);
                const dots: string[] = [];
                info?.records.forEach((r) => dots.push(r.type === 'urine' ? DOT.urine : DOT.ovulation));
                info?.entries.forEach((x) => {
                  if (x.kind === 'symptom') dots.push(DOT.symptom);
                  else if (LIFESTYLE.has(x.kind)) dots.push(DOT.lifestyle);
                  else if (x.kind === 'note') dots.push(DOT.note);
                });
                const isSel = d === selected;
                const isToday = d === today();
                const labels = [
                  formatDate(d + 'T12:00:00'),
                  period && 'period',
                  e.period && 'estimated period',
                  e.fertile && 'estimated fertile window',
                  e.ovulation && 'estimated ovulation',
                  dots.length && `${dots.length} item${dots.length === 1 ? '' : 's'}`,
                ].filter(Boolean);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={isSel}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={labels.join(', ')}
                    onClick={() => {
                      setSelected(d);
                      setAdding(false);
                      setEditing(null);
                    }}
                    className={`relative flex aspect-square min-h-[44px] flex-col items-center justify-start rounded-2xl p-1 text-sm transition-colors sm:p-1.5 ${
                      inMonth ? 'text-ink' : 'text-ink-4'
                    } ${period ? 'bg-rose-100' : e.fertile ? 'bg-lavender-100/70' : 'hover:bg-lavender-50'} ${
                      e.period ? 'border border-dashed border-rose-700/60' : ''
                    } ${isSel ? 'ring-2 ring-lavender-600' : ''}`}
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday ? 'bg-lavender-600 text-white' : ''
                      } ${e.ovulation ? 'border-2 border-dashed border-lavender-600' : ''}`}
                    >
                      {fromDay(d).getDate()}
                    </span>
                    {dots.length > 0 && (
                      <span className="mt-auto flex items-center gap-0.5 pb-0.5" aria-hidden>
                        {dots.slice(0, 3).map((c, i) => (
                          <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
                        ))}
                        {dots.length > 3 && <span className="text-[9px] text-ink-3">+</span>}
                      </span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>

          <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-ink-3" aria-label="Legend">
            {LEGEND.map((l) => (
              <li key={l.label} className="flex items-center gap-1.5">
                {l.swatch}
                {l.label}
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-6">
          <section className="card card-pad" aria-label={`Details for ${formatDate(selected + 'T12:00:00')}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{formatDate(selected + 'T12:00:00')}</h2>
              {selected <= today() && !adding && (
                <button type="button" className="btn btn-soft btn-sm" onClick={() => { setAdding(true); setEditing(null); }}>
                  <Plus size={14} aria-hidden /> Add entry
                </button>
              )}
            </div>

            {(selEst.period || selEst.fertile || selEst.ovulation) && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {selEst.period && <Pill className="bg-rose-50 text-rose-700">Estimated period</Pill>}
                {selEst.fertile && <Pill>Estimated fertile window</Pill>}
                {selEst.ovulation && <Pill>Estimated ovulation</Pill>}
              </div>
            )}

            {adding && (
              <div className="mt-4 rounded-2xl bg-lavender-50/60 p-4">
                <EntryForm kinds={ALL_KINDS} defaultDate={selected} onDone={() => setAdding(false)} />
              </div>
            )}

            <ul className="mt-4 flex flex-col gap-2">
              {day.records.map((r) => {
                const s = recordSummary(r);
                const Icon = r.type === 'urine' ? FlaskConical : Droplets;
                return (
                  <li key={r.id}>
                    <Link to={`/results/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-3 transition-colors hover:bg-lavender-50">
                      <Icon size={16} style={{ color: r.type === 'urine' ? DOT.urine : DOT.ovulation }} aria-hidden />
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-semibold">{recordTitle(r)}</span>
                        <span className="block truncate text-xs text-ink-3">{s.text}</span>
                      </span>
                      <ChevronRight size={16} className="text-ink-4" aria-hidden />
                    </Link>
                  </li>
                );
              })}
              {day.entries.map((e) => (
                <li key={e.id} className="rounded-2xl border border-line p-3">
                  {editing?.id === e.id ? (
                    <EntryForm kinds={[e.kind]} initial={e} onDone={() => setEditing(null)} />
                  ) : (
                    <div className="flex items-center gap-3">
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-semibold">{KIND_LABEL[e.kind]}</span>
                        <span className="block text-xs text-ink-3">{entrySummary(e)}{e.note ? ` · ${e.note}` : ''}</span>
                      </span>
                      <button type="button" className="btn btn-ghost btn-icon" aria-label={`Edit ${KIND_LABEL[e.kind]}`} onClick={() => { setEditing(e); setAdding(false); }}>
                        <Pencil size={15} aria-hidden />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {!day.records.length && !day.entries.length && !adding && (
              <p className="muted mt-3">{selected > today() ? 'Nothing planned. You can add entries once the day arrives.' : 'Nothing recorded on this day.'}</p>
            )}
          </section>

          <section className="card card-pad" aria-labelledby="cycle-title">
            <h2 id="cycle-title" className="font-semibold">Cycle overview</h2>
            {estimate ? (
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-lavender-50 p-3">
                  <dt className="text-xs text-ink-3">Last period started</dt>
                  <dd className="mt-0.5 font-semibold">{formatDate(estimate.starts[estimate.starts.length - 1] + 'T12:00:00')}</dd>
                </div>
                <div className="rounded-2xl bg-lavender-50 p-3">
                  <dt className="text-xs text-ink-3">Average cycle</dt>
                  <dd className="mt-0.5 font-semibold">{estimate.averageLength} days{estimate.basedOn === 'default' && ' (default)'}</dd>
                </div>
                <div className="rounded-2xl border border-dashed border-rose-700/40 p-3">
                  <dt className="text-xs text-ink-3">Next period · estimate</dt>
                  <dd className="mt-0.5 font-semibold">{formatDate(estimate.nextPeriod + 'T12:00:00')}</dd>
                </div>
                <div className="rounded-2xl border border-dashed border-lavender-400 p-3">
                  <dt className="text-xs text-ink-3">Fertile window · estimate</dt>
                  <dd className="mt-0.5 font-semibold">
                    {formatDate(estimate.fertileStart + 'T12:00:00').replace(/,? \d{4}$/, '')} to {formatDate(estimate.fertileEnd + 'T12:00:00').replace(/,? \d{4}$/, '')}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="muted mt-2">Log your period days to see cycle estimates here.</p>
            )}
            <div className="mt-4">
              <Notice>
                {estimate?.basedOn === 'default'
                  ? 'Using a default 28 day cycle until you log at least two period starts. '
                  : ''}
                Estimates assume ovulation about 14 days before the next period. Real cycles vary, so these dates are
                estimates only, not a diagnosis and not a form of contraception.
              </Notice>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
