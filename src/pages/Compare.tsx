import { useRef, useState, type PointerEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Cpu, Palette, Scale, Sparkles, Trash } from 'lucide-react';
import { comparisonsApi, errorMessage, type Comparison } from '../lib/api';
import { useRecordImage, useRecords, type Box, type UrineRecord } from '../lib/records';
import { syncsToAccount, useSession } from '../lib/session';
import { DetectionOverlay } from '../components/scan/ScanParts';
import { EmptyState, Notice, PageHeader, Segmented } from '../components/ui';
import { PARAM_BY_KEY } from '../lib/urine';

type Ref = { label: 'glucose' | 'ketone'; x: number; y: number; w: number; h: number };

async function sha256(dataUrl: string) {
  const bytes = await (await fetch(dataUrl)).arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Lets a person draw the true pad boxes on the photo. */
function ReferenceDrawer({ src, boxes, refs, setRefs }: { src: string; boxes: Box[]; refs: Ref[]; setRefs: (r: Ref[]) => void }) {
  const [label, setLabel] = useState<Ref['label']>('glucose');
  const [draft, setDraft] = useState<Ref | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pt = (e: PointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented label="Reference label to draw" value={label} onChange={setLabel} options={[{ value: 'glucose', label: 'Draw glucose' }, { value: 'ketone', label: 'Draw ketone' }]} />
        {refs.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRefs([])}>
            <Trash size={14} aria-hidden /> Clear reference boxes
          </button>
        )}
      </div>
      <div className="relative">
        <DetectionOverlay src={src} boxes={boxes} alt="Strip photo with model detections" />
        <div
          ref={area}
          className="absolute inset-0 cursor-crosshair touch-none"
          data-testid="reference-area"
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            start.current = pt(e);
            setDraft({ label, ...start.current, w: 0, h: 0 });
          }}
          onPointerMove={(e) => {
            if (!start.current) return;
            const p = pt(e);
            const s = start.current;
            setDraft({ label, x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
          }}
          onPointerUp={() => {
            if (draft && draft.w > 0.005 && draft.h > 0.005) setRefs([...refs.filter((r) => r.label !== draft.label), draft]);
            start.current = null;
            setDraft(null);
          }}
        >
          {[...refs, ...(draft ? [draft] : [])].map((r, i) => (
            <div
              key={i}
              className="pointer-events-none absolute border-2 border-dashed border-amber-700 bg-amber-100/20"
              style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}
            >
              <span className="absolute left-0 top-full mt-0.5 whitespace-nowrap rounded bg-amber-700 px-1 text-[9px] font-bold text-white">ref {r.label}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-ink-3">
        Solid boxes are the model's detections. Drag on the photo to draw where each pad really is (dashed). Zoom in on
        your device if the pads are small.
      </p>
    </div>
  );
}

export default function Compare() {
  const { id } = useParams();
  const session = useSession();
  const records = useRecords();
  const record = records.find((r) => r.id === id) as UrineRecord | undefined;
  const image = useRecordImage(record);
  const [refs, setRefs] = useState<Ref[]>([]);
  const [result, setResult] = useState<Comparison | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!record || record.type !== 'urine' || record.method !== 'camera')
    return (
      <EmptyState icon={<Scale size={24} strokeWidth={1.75} />} title="Nothing to compare" action={<Link to="/records" className="btn btn-primary">My Records</Link>}>
        Comparisons use a saved urine strip scan with its photo.
      </EmptyState>
    );

  const detections = (record.boxes ?? []).filter((b) => !/strip/i.test(b.label));
  const camera = record.readings.filter((r) => r.source === 'camera');

  async function run() {
    if (!image) return;
    setBusy(true);
    setError('');
    try {
      setResult(
        await comparisonsApi.create({
          image_sha256: await sha256(image),
          model: record!.model ?? 'unknown',
          detections: detections.map(({ x, y, w, h, label, confidence }) => ({ x, y, w, h, label, confidence })),
          colour: camera.map(({ key, level, tone, source, confidence }) => ({ key, level, tone, source, confidence })),
          gemini: record!.explanation ?? null,
          reference: refs.length ? refs : null,
        }),
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const report = result?.report;
  return (
    <div className="flex flex-col gap-6">
      <Link to={`/results/${record.id}`} className="btn btn-ghost btn-sm -ml-3 self-start">
        <ArrowLeft size={14} aria-hidden /> Back to result
      </Link>
      <PageHeader eyebrow="Evaluation" title="Computer vision and AI, side by side">
        Each output is shown and stored separately. Agreement between them is not evidence of medical accuracy.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="card card-pad">
          {image ? <ReferenceDrawer src={image} boxes={detections} refs={refs} setRefs={setRefs} /> : <Notice>The photo for this result is not available on this device.</Notice>}
        </div>
        <div className="flex flex-col gap-4">
          <section className="card card-pad" aria-labelledby="cv-h">
            <h2 id="cv-h" className="flex items-center gap-2 font-semibold"><Cpu size={16} aria-hidden /> YOLO26s detections</h2>
            <p className="muted">{record.model}</p>
            <ul className="mt-2 text-sm">
              {detections.length ? detections.map((d) => <li key={d.label}>{d.label}: detection confidence {Math.round(d.confidence * 100)}%</li>) : <li>No pads detected.</li>}
            </ul>
          </section>
          <section className="card card-pad" aria-labelledby="col-h">
            <h2 id="col-h" className="flex items-center gap-2 font-semibold"><Palette size={16} aria-hidden /> Colour analysis (Culori)</h2>
            <ul className="mt-2 text-sm">
              {camera.map((r) => (
                <li key={r.key}>
                  {PARAM_BY_KEY[r.key].name}: {r.level}
                  {r.colour && ` · ΔE ${r.colour.delta_e}${r.colour.chart_validated ? '' : ' · illustrative chart'}`}
                  {r.corrected_from && ` · corrected from ${r.corrected_from}`}
                </li>
              ))}
            </ul>
          </section>
          <section className="card card-pad" aria-labelledby="ai-h">
            <h2 id="ai-h" className="flex items-center gap-2 font-semibold"><Sparkles size={16} aria-hidden /> Gemini explanation</h2>
            {record.explanation ? (
              <p className="mt-2 text-sm text-ink-2">{record.explanation.summary}</p>
            ) : (
              <p className="muted mt-2">None yet. Create one on the <Link to={`/results/${record.id}`} className="font-semibold text-lavender-700 underline">result page</Link>.</p>
            )}
          </section>
        </div>
      </div>

      {syncsToAccount(session) ? (
        <button type="button" className="btn btn-primary btn-lg self-start" onClick={run} disabled={busy || !image}>
          <Scale size={18} aria-hidden /> {busy ? 'Comparing' : refs.length ? 'Compare against my reference boxes' : 'Compare outputs'}
        </button>
      ) : (
        <Notice>Sign in with health record storage turned on to run and save comparisons.</Notice>
      )}
      {error && <Notice kind="warning">{error}</Notice>}

      {report && (
        <section className="card card-pad flex flex-col gap-4" aria-labelledby="report-h" aria-live="polite">
          <h2 id="report-h" className="h3">Comparison report</h2>
          <Notice kind="warning">{report.notice}</Notice>
          {report.detection ? (
            <dl className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
              {(['precision', 'recall', 'f1', 'tp', 'fp', 'fn'] as const).map((k) => (
                <div key={k} className="rounded-2xl bg-lavender-50 p-3">
                  <dt className="text-[11px] uppercase text-ink-3">{k}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{typeof report.detection![k] === 'number' && k.length > 2 ? (report.detection![k] as number).toFixed(2) : report.detection![k]}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="muted">No reference boxes were drawn, so detection accuracy was not measured.</p>
          )}
          <div>
            <p className="text-sm font-semibold">Gemini factual check</p>
            <p className="muted">
              {!report.gemini.checked
                ? 'No Gemini explanation to check.'
                : report.gemini.consistent
                  ? 'The explanation only refers to measured parameters and levels, with no diagnostic or prescribing language.'
                  : `${report.gemini.issues?.length} issue(s) found.`}
            </p>
          </div>
          {report.disagreements.length > 0 && (
            <div>
              <p className="text-sm font-semibold">Disagreements</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-ink-2">
                {report.disagreements.map((d, i) => (
                  <li key={i}>{d.type.replace(/_/g, ' ')}{d.label ? `: ${d.label}` : ''}{d.parameter ? `: ${d.parameter}` : ''}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
