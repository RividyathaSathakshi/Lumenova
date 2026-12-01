import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Camera,
  CircleCheck,
  ClipboardPen,
  FileSearch,
  MapPin,
  MessageCircle,
  Plus,
  RotateCcw,
  Trash,
  TriangleExclamationPoint,
} from 'lucide-react';
import { ConfirmDialog, EmptyState, Notice, Pill, SafetyNote, SectionTitle, ToneBadge } from '../components/ui';
import { DetectionOverlay } from '../components/scan/ScanParts';
import { HistoryChart } from '../components/HistoryChart';
import { deleteRecord, updateRecord, useRecordImage, useRecords, type LumenovaRecord, type OvulationRecord, type UrineReading, type UrineRecord } from '../lib/records';
import { getChart } from '../lib/charts';
import { AiExplanation } from '../components/AiExplanation';
import { toneFor } from '../lib/urine';
import { formatDateTime } from '../lib/format';
import { PARAM_BY_KEY, URINE_PARAMS, meaningFor, nextStepFor, type Tone } from '../lib/urine';
import { OVULATION_INFO, PEAK_AT, RISING_AT } from '../lib/ovulation';
import { PALETTES, type PadKind } from '../lib/colour';

const ease = [0.22, 1, 0.36, 1] as const;
const rank: Record<Tone, number> = { flagged: 3, borderline: 2, normal: 1, neutral: 0 };

function Section({ index, title, subtitle, children, delay = 0 }: { index: number; title: string; subtitle?: string; children: React.ReactNode; delay?: number }) {
  return (
    <motion.section
      className="card card-pad flex flex-col gap-5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease }}
    >
      <SectionTitle index={index} title={title}>
        {subtitle}
      </SectionTitle>
      {children}
    </motion.section>
  );
}

function SourceBadge({ source }: { source: 'camera' | 'manual' }) {
  return source === 'camera' ? (
    <Pill>
      <Camera size={12} aria-hidden /> Camera
    </Pill>
  ) : (
    <Pill className="bg-sage-50 text-sage-700">
      <ClipboardPen size={12} aria-hidden /> Entered by you
    </Pill>
  );
}

function ChartRow({ kind, level, sampleHex }: { kind: PadKind; level: string; sampleHex?: string }) {
  return (
    <div className="flex items-end gap-2">
      {sampleHex && (
        <div className="flex flex-col items-center gap-1">
          <span className="h-7 w-7 rounded-lg ring-1 ring-line" style={{ backgroundColor: sampleHex }} title="Colour measured from your photo" />
          <span className="text-[10px] text-ink-3">Yours</span>
        </div>
      )}
      <div className="flex flex-1 gap-1">
        {PALETTES[kind].map((sw) => {
          const active = sw.level === level;
          return (
            <div key={sw.level} className="flex flex-1 flex-col items-center gap-1">
              <span className={`h-7 w-full rounded-lg ${active ? 'ring-2 ring-lavender-600 ring-offset-2' : ''}`} style={{ backgroundColor: sw.hex }} />
              <span className={`text-[10px] ${active ? 'font-bold text-ink' : 'text-ink-3'}`}>{sw.level === 'Negative' ? 'Neg' : sw.level}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function UrineDetected({ r, isSample }: { r: UrineRecord; isSample: boolean }) {
  const missing = URINE_PARAMS.filter((p) => !r.readings.some((x) => x.key === p.key));
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2">
        {r.readings.map((x, i) => {
          const p = PARAM_BY_KEY[x.key];
          return (
            <motion.li
              key={x.key}
              className="rounded-2xl border border-line p-4"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.1 + i * 0.06, ease }}
              whileHover={{ y: -2 }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-ink-3">{p.name}</p>
                  <p className="mt-0.5 text-2xl font-semibold tracking-tight">{x.level}</p>
                </div>
                <ToneBadge tone={x.tone} />
              </div>
              {x.source === 'camera' && p.camera && (x.key === 'glucose' || x.key === 'ketone') && (
                <div className="mt-4">
                  <ChartRow kind={x.key} level={x.level} sampleHex={x.sampleHex} />
                </div>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <SourceBadge source={x.source} />
                {x.confidence !== undefined && (
                  <span className="text-xs text-ink-3" title="How sure the model is that it found this pad. Not medical accuracy.">
                    Pad detection confidence {Math.round(x.confidence * 100)}%
                  </span>
                )}
                {x.corrected_from && <Pill className="bg-amber-50 text-amber-700">Corrected from {x.corrected_from}</Pill>}
              </div>
              {x.colour && <ColourDetails c={x.colour} />}
              {x.source === 'camera' && !isSample && <CorrectReading r={r} x={x} />}
            </motion.li>
          );
        })}
      </ul>
      {missing.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl bg-lavender-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-2">
            <span className="font-semibold">Not recorded:</span> {missing.map((p) => p.name).join(', ')}.
            {r.method === 'camera' && ' The camera currently reads glucose and ketone pads only.'}
          </p>
          {!isSample && (
            <Link to={`/scan/manual?record=${r.id}`} className="btn btn-secondary btn-sm shrink-0">
              <Plus size={14} aria-hidden /> Add by hand
            </Link>
          )}
        </div>
      )}
    </>
  );
}

function ColourDetails({ c }: { c: NonNullable<UrineReading['colour']> }) {
  const chart = getChart(c.chart_id);
  const close = c.runner_up_delta_e !== null && c.runner_up_delta_e - c.delta_e < 2;
  return (
    <details className="mt-3 rounded-xl bg-lavender-50/60 px-3 py-2 text-xs text-ink-2">
      <summary className="cursor-pointer font-semibold text-ink">How the colour was read</summary>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-ink-3">Chart</dt>
        <dd>{chart.name}{!c.chart_validated && ' · illustrative, not validated'}</dd>
        <dt className="text-ink-3">Colour difference</dt>
        <dd>ΔE2000 {c.delta_e}{c.runner_up_delta_e !== null && ` (next closest ${c.runner_up_delta_e})`}</dd>
        <dt className="text-ink-3">CIELAB</dt>
        <dd>L {c.lab[0]} · a {c.lab[1]} · b {c.lab[2]}</dd>
        <dt className="text-ink-3">Pixels used</dt>
        <dd>{c.pixels_used} (glare and darkest 10% removed)</dd>
      </dl>
      {close && <p className="mt-2 text-amber-700">Two chart levels were almost equally close, so this reading is uncertain. Compare with your kit chart and correct it if needed.</p>}
    </details>
  );
}

function CorrectReading({ r, x }: { r: UrineRecord; x: UrineReading }) {
  const [open, setOpen] = useState(false);
  const levels = PARAM_BY_KEY[x.key].levels.map((l) => l.label);
  if (!open)
    return (
      <button type="button" className="btn btn-ghost btn-sm mt-2 -ml-2" onClick={() => setOpen(true)}>
        Correct this reading
      </button>
    );
  return (
    <div className="mt-3 rounded-xl border border-line p-3">
      <p className="text-xs text-ink-3">Compare the pad with your kit chart and choose the level you see.</p>
      <div role="radiogroup" aria-label={`Correct ${PARAM_BY_KEY[x.key].name}`} className="mt-2 flex flex-wrap gap-1.5">
        {levels.map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={l === x.level}
            className="chip"
            onClick={() => {
              const readings = r.readings.map((y) =>
                y.key === x.key
                  ? { ...y, level: l, tone: toneFor(x.key, l), corrected_from: y.corrected_from ?? (l === y.level ? undefined : y.level) }
                  : y,
              );
              updateRecord(r.id, { readings } as Partial<UrineRecord>);
              setOpen(false);
            }}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

function RatioGauge({ ratio }: { ratio: number }) {
  const max = 1.6;
  const pos = (v: number) => `${(Math.min(v, max) / max) * 100}%`;
  return (
    <div className="pt-6">
      <div className="relative h-3 rounded-full bg-gradient-to-r from-lavender-100 via-amber-100 to-sage-100">
        {[RISING_AT, PEAK_AT].map((t) => (
          <span key={t} className="absolute -top-1 h-5 w-px bg-ink/30" style={{ left: pos(t) }} aria-hidden />
        ))}
        <motion.span
          className="absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-lavender-600 shadow-lift"
          initial={{ left: '0%' }}
          animate={{ left: pos(ratio) }}
          transition={{ duration: 1, ease }}
          aria-hidden
        />
      </div>
      <div className="relative mt-2 h-4 text-[11px] text-ink-3">
        <span className="absolute left-0">Low</span>
        <span className="absolute -translate-x-1/2" style={{ left: pos(RISING_AT) }}>{RISING_AT}</span>
        <span className="absolute -translate-x-1/2" style={{ left: pos(PEAK_AT) }}>{PEAK_AT}</span>
        <span className="absolute right-0">Peak</span>
      </div>
    </div>
  );
}

function OvulationDetected({ r }: { r: OvulationRecord }) {
  const info = OVULATION_INFO[r.category];
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-3xl font-semibold tracking-tight">{r.category}</p>
        <ToneBadge tone={info.tone} label={info.short} />
        <SourceBadge source={r.method === 'camera' ? 'camera' : 'manual'} />
      </div>
      {r.ratio !== undefined ? (
        <>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              ['Control (C)', r.c?.toFixed(2)],
              ['Test (T)', r.t?.toFixed(2)],
              ['T/C ratio', r.ratio.toFixed(2)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-lavender-50 px-2 py-3">
                <dt className="text-[11px] text-ink-3">{k}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <RatioGauge ratio={r.ratio} />
          <p className="text-xs text-ink-3">C and T values are line darkness from 0 (white) to 1 (black), measured where you placed the markers.</p>
        </>
      ) : (
        <p className="muted">Entered by you from a visual comparison, so there is no measured ratio.</p>
      )}
    </div>
  );
}

function ResultImage({ r, image }: { r: LumenovaRecord; image?: string }) {
  if (!image) return null;
  if (r.type === 'urine') return <DetectionOverlay src={image} boxes={r.boxes ?? []} alt="Your strip photo with detected pads outlined" />;
  return (
    <div className="relative overflow-hidden rounded-3xl bg-ink/5">
      <img src={image} alt="Your ovulation strip photo with the C and T markers" className="block w-full" />
      {r.marks &&
        (['c', 't'] as const).map((k, i) => (
          <motion.span
            key={k}
            className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow"
            style={{ left: `${r.marks![k].x * 100}%`, top: `${r.marks![k].y * 100}%`, backgroundColor: k === 'c' ? '#6F5CB2' : '#A2384B' }}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3 + i * 0.15, type: 'spring', stiffness: 400, damping: 22 }}
          >
            {k.toUpperCase()}
          </motion.span>
        ))}
    </div>
  );
}

function MethodPanel({ r, isSample }: { r: LumenovaRecord; isSample: boolean }) {
  const q = r.type === 'urine' ? r.quality : undefined;
  return (
    <div className="mt-4 rounded-2xl border border-line bg-white p-4 text-xs leading-relaxed text-ink-2">
      <p className="font-semibold text-ink">How this result was produced</p>
      {r.type === 'urine' && r.method === 'camera' ? (
        <p className="mt-1">
          Pads located by the {r.model ?? 'lumenova-strips'} YOLO26s model, colours read in the browser with Culori (CIELAB,
          CIEDE2000). Only glucose and ketone are read by camera.
        </p>
      ) : r.type === 'ovulation' && r.method === 'camera' ? (
        <p className="mt-1">Line darkness measured on this device where you placed the C and T markers.</p>
      ) : (
        <p className="mt-1">Entered by hand from the kit chart.</p>
      )}
      {q && (
        <p className="mt-2">
          Image quality: brightness {q.brightness}, sharpness {q.sharpness}
          {q.issues.length ? ` · flagged: ${q.issues.join(', ')}` : ' · no issues found'}
        </p>
      )}
      {r.type === 'urine' && r.method === 'camera' && !isSample && (
        <Link to={`/compare/${r.id}`} className="btn btn-ghost btn-sm mt-2 -ml-2">
          Compare computer vision and AI
        </Link>
      )}
    </div>
  );
}

function Notes({ r }: { r: LumenovaRecord }) {
  const [value, setValue] = useState(r.notes ?? '');
  const [saved, setSaved] = useState(false);
  const dirty = value.trim() !== (r.notes ?? '');
  return (
    <div className="card card-pad">
      <label htmlFor="record-notes" className="label">
        Notes
      </label>
      <textarea
        id="record-notes"
        rows={3}
        maxLength={500}
        className="input resize-none"
        placeholder="Anything that might help you later, like time of day or how you felt"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setSaved(false);
        }}
      />
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!dirty}
          onClick={() => {
            updateRecord(r.id, { notes: value.trim() || undefined });
            setSaved(true);
          }}
        >
          Save note
        </button>
        <AnimatePresence>
          {saved && (
            <motion.span className="flex items-center gap-1 text-xs font-semibold text-sage-700" initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
              <CircleCheck size={14} aria-hidden /> Saved
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function Result() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const records = useRecords();
  const state = (location.state ?? {}) as { fresh?: boolean; storageFailed?: boolean; record?: LumenovaRecord };
  const isSample = id === 'sample';
  const record = isSample ? state.record : records.find((r) => r.id === id);
  const image = useRecordImage(record);
  const [confirm, setConfirm] = useState(false);
  const [toast, setToast] = useState(!!state.fresh);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!record) {
    return (
      <EmptyState
        icon={<FileSearch size={24} strokeWidth={1.75} />}
        title={isSample ? 'Sample result expired' : 'Record not found'}
        action={
          <Link to={isSample ? '/scan/urine' : '/records'} className="btn btn-primary">
            {isSample ? 'Try the sample again' : 'Go to My Records'}
          </Link>
        }
      >
        {isSample ? 'Sample results are not saved.' : 'It may have been deleted, or saved in a different browser.'}
      </EmptyState>
    );
  }

  const tones: Tone[] =
    record.type === 'urine' ? record.readings.map((x) => x.tone) : [OVULATION_INFO[record.category].tone];
  const topTone = [...tones].sort((a, b) => rank[b] - rank[a])[0] ?? 'neutral';
  const askQuery = encodeURIComponent(
    record.type === 'urine' ? 'What do my latest urine strip readings generally mean?' : 'What does my latest ovulation test result generally mean?',
  );

  return (
    <div className="flex flex-col gap-6">
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            className="fixed bottom-6 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-lift"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            <CircleCheck size={18} className="text-sage-300" aria-hidden />
            {state.storageFailed ? 'Shown, but this browser could not save it' : 'Saved to My Records'}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn btn-ghost btn-sm -ml-3" onClick={() => navigate(isSample ? '/scan/urine' : '/records')}>
          <ArrowLeft size={14} aria-hidden /> {isSample ? 'Back to scan' : 'My Records'}
        </button>
        {!isSample && (
          <button type="button" className="btn btn-ghost btn-sm text-rose-700" onClick={() => setConfirm(true)}>
            <Trash size={14} aria-hidden /> Delete
          </button>
        )}
      </div>

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">{record.type === 'urine' ? 'Urine test result' : 'Ovulation test result'}</p>
          {isSample && <Pill>Sample, not saved</Pill>}
        </div>
        <h1 className="h1 mt-2">{formatDateTime(record.createdAt)}</h1>
        {record.type === 'urine' && record.model && <p className="muted mt-1">Detected with model {record.model}</p>}
      </header>

      {state.storageFailed && (
        <Notice kind="warning">Your browser storage is full or blocked, so this result could not be saved. Export or delete older records to free space.</Notice>
      )}

      <div className={`grid gap-6 ${image ? 'lg:grid-cols-[1fr_1.35fr]' : ''}`}>
        {image && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} className="lg:sticky lg:top-8 lg:self-start">
            <ResultImage r={record} image={image} />
            <MethodPanel r={record} isSample={isSample} />
          </motion.div>
        )}

        <div className="flex flex-col gap-6">
          <Section index={1} title="What was detected" subtitle={record.type === 'urine' ? 'Readings from your strip' : 'Control and test lines'}>
            {record.type === 'urine' ? <UrineDetected r={record} isSample={isSample} /> : <OvulationDetected r={record} />}
          </Section>

          {isSample ? (
            <Notice title="Graph not shown for samples">
              Graphs only use your own saved results. Sample and dataset photos are kept separate from your records.
            </Notice>
          ) : (
            <motion.section
              className="card card-pad flex flex-col gap-4"
              aria-labelledby="graph-title"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.05, ease }}
            >
              <div>
                <h2 id="graph-title" className="h3">Your graph</h2>
                <p className="muted mt-0.5">This result alongside your saved history</p>
              </div>
              <HistoryChart record={record} records={records} />
            </motion.section>
          )}

          <Section index={2} title="What the result generally means" delay={0.08}>
            {record.type === 'urine' ? (
              <ul className="flex flex-col gap-3">
                {[...record.readings]
                  .sort((a, b) => rank[b.tone] - rank[a.tone])
                  .map((x) => (
                    <li key={x.key} className="flex gap-3">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${x.tone === 'flagged' ? 'bg-rose-700' : x.tone === 'borderline' ? 'bg-amber-700' : x.tone === 'normal' ? 'bg-sage-600' : 'bg-lavender-400'}`} aria-hidden />
                      <p className="text-sm leading-relaxed text-ink-2">
                        <span className="font-semibold text-ink">{PARAM_BY_KEY[x.key].name} {x.level}.</span> {meaningFor(x.key, x.tone)}
                      </p>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-sm leading-relaxed text-ink-2">{OVULATION_INFO[record.category].meaning}</p>
            )}
            <p className="text-xs leading-relaxed text-ink-3">
              This is general information, not a diagnosis. Many everyday factors can change a strip reading.
            </p>
          </Section>

          <AiExplanation record={record} isSample={isSample} />

          <Section index={3} title="What you can consider next" delay={0.16}>
            <p className="text-sm leading-relaxed text-ink-2">
              {record.type === 'urine' ? nextStepFor(topTone) : OVULATION_INFO[record.category].next}
            </p>
            {record.type === 'urine' && topTone === 'flagged' && (
              <Notice kind="warning" title="When to get help quickly">
                Seek medical care promptly if you feel very unwell, for example with vomiting, confusion, fast breathing,
                severe pain or fever.
              </Notice>
            )}
            <div className="flex flex-wrap gap-2">
              <Link to={`/ask?q=${askQuery}${isSample ? '' : `&record=${record.id}`}`} className="btn btn-soft btn-sm">
                <MessageCircle size={14} aria-hidden /> Ask Lumenova
              </Link>
              <Link to="/nearby" className="btn btn-secondary btn-sm">
                <MapPin size={14} aria-hidden /> Nearby healthcare
              </Link>
              <Link to={record.type === 'urine' ? '/scan/urine' : '/scan/ovulation'} className="btn btn-secondary btn-sm">
                <RotateCcw size={14} aria-hidden /> Test again
              </Link>
            </div>
          </Section>

          <motion.details
            className="card card-pad group"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold">
              <TriangleExclamationPoint size={16} className="text-amber-700" aria-hidden /> Limitations of this result
            </summary>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-ink-2">
              {record.type === 'urine' ? (
                <>
                  <li>Pad detection confidence shows how sure the model is that it found a pad. It does not measure medical accuracy.</li>
                  <li>Colours are matched to an approximate reference chart. Strip brands use different colours and timings.</li>
                  <li>The Typical, Borderline and Flagged labels are general guides and have not been clinically validated.</li>
                  <li>Lighting, shadows, camera processing and reading time all change how a pad looks.</li>
                </>
              ) : (
                <>
                  <li>The 0.8 and 1.0 ratio cut offs are not clinically validated, and brands differ in how they define a positive.</li>
                  <li>Phone cameras adjust brightness and colour automatically, which can change the measured darkness.</li>
                  <li>Ovulation tests detect an LH surge. They do not confirm ovulation and are not contraception.</li>
                </>
              )}
            </ul>
          </motion.details>

          {!isSample && <Notes key={record.id} r={record} />}
          <SafetyNote compact />
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        title="Delete this record?"
        confirmLabel="Delete record"
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          deleteRecord(record.id);
          navigate('/records', { replace: true });
        }}
      >
        This removes it from this browser. It cannot be undone.
      </ConfirmDialog>
    </div>
  );
}
