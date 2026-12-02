import { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, TriangleExclamationPoint } from 'lucide-react';
import { ApiError, explain, NotConnectedError, type Explanation, type Measurement } from '../lib/api';
import { updateRecord, type LumenovaRecord } from '../lib/records';
import { PARAM_BY_KEY } from '../lib/urine';
import { Notice } from './ui';
import { offlineExplanation } from '../lib/explainOffline';

/** The exact measured values sent to Gemini. Nothing else about the user is included. */
export function measurementsFor(r: LumenovaRecord): Measurement[] {
  if (r.type === 'urine')
    return r.readings.map((x) => ({ parameter: PARAM_BY_KEY[x.key].name, value: x.level, source: x.source, status: x.tone }));
  const m: Measurement[] = [{ parameter: 'LH category', value: r.category, source: r.method === 'camera' ? 'calculated' : 'manual' }];
  if (r.ratio !== undefined) m.push({ parameter: 'T/C ratio', value: r.ratio.toFixed(2), source: 'calculated' });
  return m;
}

/**
 * AI generated explanation, kept visually and structurally separate from measurements.
 * Only runs when the person asks for it.
 */
export function AiExplanation({ record, isSample }: { record: LumenovaRecord; isSample: boolean }) {
  const [local, setLocal] = useState<Explanation | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const exp = local ?? record.explanation ?? offlineExplanation(record);
  const measurements = measurementsFor(record);

  async function run() {
    setBusy(true);
    setError('');
    try {
      const e = await explain({
        test_type: record.type,
        measurements,
        quality: record.type === 'urine' ? record.quality : null,
      });
      setLocal(e);
      if (!isSample) updateRecord(record.id, { explanation: e } as Partial<LumenovaRecord>);
    } catch (e) {
      if (e instanceof NotConnectedError || (e instanceof ApiError && e.code !== 'rate_limited')) {
        setLocal(offlineExplanation(record));
        return;
      }
      setError(
        e instanceof ApiError
            ? e.message
            : 'The AI explanation could not be created.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.section
      className="rounded-3xl border border-dashed border-lavender-300 bg-lavender-50/40 p-5 sm:p-6"
      aria-labelledby="ai-title"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="ai-title" className="flex items-center gap-2 text-base font-semibold">
          <Sparkles size={18} className="text-lavender-600" aria-hidden /> What this means
        </h2>
        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-3">Generated text, not a measurement</span>
      </div>
      {!exp ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm text-ink-2">
            Gemini can explain these results in plain language. Only the values shown in section 1 are sent:{' '}
            {measurements.map((m) => `${m.parameter} ${m.value}`).join(', ')}.
          </p>
          {error && <Notice kind="warning">{error}</Notice>}
          <button type="button" className="btn btn-soft self-start" onClick={run} disabled={busy}>
            <Sparkles size={16} aria-hidden /> {busy ? 'Writing explanation' : 'Explain with Gemini'}
          </button>
          {busy && (
            <div className="flex flex-col gap-2" aria-hidden>
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-4/5" />
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3 text-sm leading-relaxed text-ink-2">
          <p>{exp.summary}</p>
          {exp.items.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {exp.items.map((i) => (
                <li key={i.parameter}>
                  <span className="font-semibold text-ink">{i.parameter}:</span> {i.explanation}
                </li>
              ))}
            </ul>
          )}
          {exp.next_steps.length > 0 && (
            <ul className="list-disc pl-5">
              {exp.next_steps.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          {exp.uncertainty && <p className="text-xs text-ink-3">{exp.uncertainty}</p>}
          {(exp.checks?.dropped_unmeasured_items ?? 0) > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-amber-700">
              <TriangleExclamationPoint size={14} aria-hidden /> Parts of the AI answer that referred to values not measured were removed.
            </p>
          )}
          <p className="text-[11px] text-ink-3">Written by {exp.model}. AI text can be wrong and is not a diagnosis.</p>
        </div>
      )}
    </motion.section>
  );
}
