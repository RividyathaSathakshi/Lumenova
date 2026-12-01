import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Droplets, FileDown, FileSpreadsheet, FlaskConical, MonitorSmartphone, NotebookPen, Search, Trash } from 'lucide-react';
import { ConfirmDialog, EmptyState, Notice, PageHeader, Pill, Segmented, ToneBadge } from '../components/ui';
import { clearRecords, deleteRecord, useRecordImage, useRecords, type LumenovaRecord } from '../lib/records';
import { recordPlainText, recordSummary, recordTitle } from '../lib/summary';
import { formatDateTime } from '../lib/format';
import { exportCsv, exportPdf } from '../lib/export';

type TypeFilter = 'all' | 'urine' | 'ovulation';
type MethodFilter = 'all' | 'camera' | 'manual';

function Thumb({ r, Icon }: { r: LumenovaRecord; Icon: typeof FlaskConical }) {
  const image = useRecordImage(r);
  return image ? (
    <img src={image} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover" />
  ) : (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-lavender-50 text-lavender-600">
      <Icon size={22} strokeWidth={1.75} aria-hidden />
    </span>
  );
}

export default function Records() {
  const records = useRecords();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [method, setMethod] = useState<MethodFilter>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [toDelete, setToDelete] = useState<LumenovaRecord | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [busy, setBusy] = useState<'pdf' | null>(null);
  const [exportError, setExportError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const f = from ? new Date(from + 'T00:00:00').getTime() : -Infinity;
    const t = to ? new Date(to + 'T23:59:59').getTime() : Infinity;
    return records.filter((r) => {
      if (type !== 'all' && r.type !== type) return false;
      if (method !== 'all' && r.method !== method) return false;
      const ts = new Date(r.createdAt).getTime();
      if (ts < f || ts > t) return false;
      if (!q) return true;
      return `${recordPlainText(r)} ${r.notes ?? ''} ${recordTitle(r)}`.toLowerCase().includes(q);
    });
  }, [records, query, type, method, from, to]);

  async function pdf() {
    setBusy('pdf');
    setExportError('');
    try {
      await exportPdf(filtered);
    } catch {
      setExportError('The PDF could not be created. Please try again, or export as CSV.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="My Records"
        title="Your saved results"
        actions={
          records.length > 0 && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportCsv(filtered)} disabled={!filtered.length}>
                <FileSpreadsheet size={14} aria-hidden /> Export CSV
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={pdf} disabled={!filtered.length || busy === 'pdf'}>
                <FileDown size={14} aria-hidden /> {busy === 'pdf' ? 'Preparing PDF' : 'Export PDF'}
              </button>
            </>
          )
        }
      />

      <Notice title="Saved in this browser only">
        <span className="inline-flex items-start gap-1">
          Records live in this browser on this device. They do not sync to your other devices, and clearing browser
          data removes them. Export them if you want a copy.
        </span>
      </Notice>
      {exportError && <Notice kind="warning">{exportError}</Notice>}

      {records.length === 0 ? (
        <EmptyState
          icon={<NotebookPen size={24} strokeWidth={1.75} />}
          title="No records yet"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/scan/urine" className="btn btn-primary">Start urine test</Link>
              <Link to="/scan/ovulation" className="btn btn-secondary">Start ovulation test</Link>
            </div>
          }
        >
          Every result you save appears here, with its date, readings and notes.
        </EmptyState>
      ) : (
        <>
          <div className="card card-pad flex flex-col gap-4">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" aria-hidden />
              <label htmlFor="record-search" className="sr-only">Search records</label>
              <input
                id="record-search"
                type="search"
                className="input pl-10"
                placeholder="Search readings or notes, for example glucose or morning"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-2">
                <Segmented label="Test type" value={type} onChange={setType} options={[{ value: 'all', label: 'All' }, { value: 'urine', label: 'Urine' }, { value: 'ovulation', label: 'Ovulation' }]} />
                <Segmented label="Method" value={method} onChange={setMethod} options={[{ value: 'all', label: 'Any method' }, { value: 'camera', label: 'Camera' }, { value: 'manual', label: 'Manual' }]} />
              </div>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="rec-from">From date</label>
                <input id="rec-from" type="date" className="input py-2 text-xs" value={from} onChange={(e) => setFrom(e.target.value)} />
                <span className="text-ink-4">to</span>
                <label className="sr-only" htmlFor="rec-to">To date</label>
                <input id="rec-to" type="date" className="input py-2 text-xs" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
          </div>

          <p className="text-sm text-ink-3" aria-live="polite">
            Showing {filtered.length} of {records.length} record{records.length === 1 ? '' : 's'}
          </p>

          <ul className="flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {filtered.map((r) => {
                const s = recordSummary(r);
                const Icon = r.type === 'urine' ? FlaskConical : Droplets;
                return (
                  <motion.li
                    key={r.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="card flex items-center gap-3 p-3 sm:gap-4 sm:p-4"
                  >
                    <Link to={`/results/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl sm:gap-4" aria-label={`Open ${recordTitle(r)} from ${formatDateTime(r.createdAt)}`}>
                      <Thumb r={r} Icon={Icon} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">{recordTitle(r)}</span>
                          <ToneBadge tone={s.tone} label={s.label} />
                          {r.method === 'manual' && <Pill className="bg-sage-50 text-sage-700">Manual</Pill>}
                        </span>
                        <span className="mt-1 block truncate text-xs text-ink-3">{formatDateTime(r.createdAt)} · {s.text}</span>
                        {r.notes && <span className="mt-1 block truncate text-xs italic text-ink-2">“{r.notes}”</span>}
                      </span>
                      <ChevronRight size={18} className="hidden shrink-0 text-ink-4 sm:block" aria-hidden />
                    </Link>
                    <button type="button" className="btn btn-ghost btn-icon shrink-0" aria-label={`Delete ${recordTitle(r)} from ${formatDateTime(r.createdAt)}`} onClick={() => setToDelete(r)}>
                      <Trash size={16} aria-hidden />
                    </button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          {filtered.length === 0 && <p className="muted text-center">No records match these filters.</p>}

          <div className="flex flex-col items-start gap-3 rounded-3xl border border-rose-100 bg-rose-50/50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <MonitorSmartphone size={20} className="mt-0.5 shrink-0 text-rose-700" aria-hidden />
              <div>
                <p className="text-sm font-semibold">Clear all records</p>
                <p className="muted">Removes every record from this browser. This cannot be undone.</p>
              </div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm shrink-0 text-rose-700" onClick={() => setClearOpen(true)}>
              <Trash size={14} aria-hidden /> Clear all
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this record?"
        confirmLabel="Delete record"
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && deleteRecord(toDelete.id)}
      >
        {toDelete && `${recordTitle(toDelete)} from ${formatDateTime(toDelete.createdAt)} will be removed from this browser.`}
      </ConfirmDialog>
      <ConfirmDialog
        open={clearOpen}
        title={`Clear all ${records.length} records?`}
        confirmLabel="Clear everything"
        onClose={() => setClearOpen(false)}
        onConfirm={clearRecords}
      >
        Every saved result and note in this browser will be permanently removed. Consider exporting a copy first.
      </ConfirmDialog>
    </div>
  );
}
