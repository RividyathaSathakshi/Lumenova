import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Camera, Check, Save } from 'lucide-react';
import { Notice, PageHeader, Pill, Segmented } from '../components/ui';
import { URINE_PARAMS, toneFor, type UrineParamKey } from '../lib/urine';
import { OVULATION_INFO, type OvulationCategory } from '../lib/ovulation';
import { getRecord, newId, saveRecord, type UrineReading, type UrineRecord } from '../lib/records';
import { toLocalInputValue } from '../lib/format';

type Kind = 'urine' | 'ovulation';

function LevelPicker({
  name,
  levels,
  value,
  onChange,
}: {
  name: string;
  levels: string[];
  value?: string;
  onChange: (v?: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1.5">
      <button type="button" role="radio" aria-checked={!value} className="chip" aria-pressed={!value} onClick={() => onChange(undefined)}>
        Not tested
      </button>
      {levels.map((l) => (
        <button key={l} type="button" role="radio" aria-checked={value === l} aria-pressed={value === l} className="chip" onClick={() => onChange(l)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export default function ManualEntry() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const existing = useMemo(() => {
    const id = params.get('record');
    const r = id ? getRecord(id) : undefined;
    return r?.type === 'urine' ? r : undefined;
  }, [params]);

  const [kind, setKind] = useState<Kind>(params.get('type') === 'ovulation' ? 'ovulation' : 'urine');
  const [when, setWhen] = useState(() => toLocalInputValue(existing ? new Date(existing.createdAt) : new Date()));
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [values, setValues] = useState<Partial<Record<UrineParamKey, string>>>(() =>
    Object.fromEntries((existing?.readings ?? []).filter((r) => r.source === 'manual').map((r) => [r.key, r.level])),
  );
  const [category, setCategory] = useState<OvulationCategory | null>(null);
  const [error, setError] = useState('');

  const cameraKeys = new Set((existing?.readings ?? []).filter((r) => r.source === 'camera').map((r) => r.key));
  const editable = URINE_PARAMS.filter((p) => !cameraKeys.has(p.key));
  const count = Object.values(values).filter(Boolean).length;

  function save() {
    const createdAt = new Date(when);
    if (Number.isNaN(createdAt.getTime())) {
      setError('Please choose a valid date and time.');
      return;
    }
    if (createdAt.getTime() > Date.now() + 60_000) {
      setError('The date and time cannot be in the future.');
      return;
    }
    let id: string;
    if (kind === 'urine') {
      const manual: UrineReading[] = (Object.entries(values) as [UrineParamKey, string | undefined][])
        .filter(([, v]) => v)
        .map(([key, level]) => ({ key, level: level!, tone: toneFor(key, level!), source: 'manual' }));
      if (!existing && manual.length === 0) {
        setError('Choose a reading for at least one pad.');
        return;
      }
      const camera = (existing?.readings ?? []).filter((r) => r.source === 'camera');
      const record: UrineRecord = existing
        ? { ...existing, notes: notes.trim() || undefined, readings: [...camera, ...manual] }
        : {
            id: newId(),
            type: 'urine',
            method: 'manual',
            createdAt: createdAt.toISOString(),
            notes: notes.trim() || undefined,
            readings: manual,
          };
      saveRecord(record);
      id = record.id;
    } else {
      if (!category) {
        setError('Choose what your test shows.');
        return;
      }
      id = newId();
      saveRecord({
        id,
        type: 'ovulation',
        method: 'manual',
        createdAt: createdAt.toISOString(),
        category,
        notes: notes.trim() || undefined,
      });
    }
    navigate(`/results/${id}`, { state: { fresh: true } });
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Scan · Manual entry" title={existing ? 'Add pads by hand' : 'Enter a result manually'}>
        {existing
          ? 'Add the pads the camera does not read yet. Camera readings stay as they are.'
          : 'Compare your strip with the colour chart on your kit, then record what you see.'}
      </PageHeader>

      {!existing && (
        <Segmented
          label="Test type"
          value={kind}
          onChange={(k) => {
            setKind(k);
            setError('');
          }}
          options={[
            { value: 'urine', label: 'Urine test' },
            { value: 'ovulation', label: 'Ovulation test' },
          ]}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <motion.div key={kind} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card card-pad flex flex-col gap-6">
          {kind === 'urine' ? (
            <>
              {existing && cameraKeys.size > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-lavender-50 p-4 text-sm">
                  <Camera size={16} className="text-lavender-600" aria-hidden />
                  <span className="text-ink-2">Read by camera:</span>
                  {existing.readings
                    .filter((r) => r.source === 'camera')
                    .map((r) => (
                      <Pill key={r.key}>
                        {URINE_PARAMS.find((p) => p.key === r.key)?.name} {r.level}
                      </Pill>
                    ))}
                </div>
              )}
              <ul className="flex flex-col divide-y divide-line">
                {editable.map((p) => (
                  <li key={p.key} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-semibold">
                        {p.name} <span className="font-normal text-ink-4">{p.short}</span>
                      </p>
                      {values[p.key] && <Check size={16} className="text-sage-600" aria-label="Entered" />}
                    </div>
                    <p className="-mt-2 text-xs text-ink-3">{p.what}</p>
                    <LevelPicker
                      name={p.name}
                      levels={p.levels.map((l) => l.label)}
                      value={values[p.key]}
                      onChange={(v) => {
                        setValues((s) => ({ ...s, [p.key]: v }));
                        setError('');
                      }}
                    />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div role="radiogroup" aria-label="What your test shows" className="grid gap-3">
              {(Object.keys(OVULATION_INFO) as OvulationCategory[]).map((c) => {
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setCategory(c);
                      setError('');
                    }}
                    className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition-colors ${active ? 'border-lavender-500 bg-lavender-50' : 'border-line bg-white hover:border-lavender-300'}`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${active ? 'border-lavender-600 bg-lavender-600' : 'border-line'}`}>
                      {active && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">{c}</span>
                      <span className="block text-xs text-ink-3">{OVULATION_INFO[c].short}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </motion.div>

        <div className="flex flex-col gap-5">
          <div className="card card-pad flex flex-col gap-4">
            <div>
              <label htmlFor="when" className="label">
                Date and time of test
              </label>
              <input
                id="when"
                type="datetime-local"
                className="input"
                value={when}
                max={toLocalInputValue(new Date())}
                disabled={!!existing}
                onChange={(e) => setWhen(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="notes" className="label">
                Notes <span className="font-normal text-ink-4">(optional)</span>
              </label>
              <textarea
                id="notes"
                rows={3}
                maxLength={500}
                className="input resize-none"
                placeholder="For example: morning sample, after exercise"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
          {error && <Notice kind="warning">{error}</Notice>}
          <button type="button" className="btn btn-primary btn-lg" onClick={save}>
            <Save size={18} aria-hidden /> {existing ? 'Save readings' : 'Save result'}
            {kind === 'urine' && count > 0 && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{count}</span>}
          </button>
          <Notice>Manually entered readings are labelled as entered by you, separate from camera readings.</Notice>
        </div>
      </div>
    </div>
  );
}
