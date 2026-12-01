import { useState } from 'react';
import { motion } from 'motion/react';
import { Activity, Brain, CalendarDays, Droplet, HeartPulse, Info, Leaf, Moon, Pencil, Salad, Sparkles, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, PageHeader, Pill, SafetyNote } from '../components/ui';
import { EntryForm } from '../components/EntryForm';
import { Reveal } from '../components/Reveal';
import { WeeklyCharts } from '../components/WeeklyCharts';
import { useRecords } from '../lib/records';
import { entrySummary, KIND_LABEL, useJournal, type EntryKind, type JournalEntry } from '../lib/journal';
import { buildSuggestions, GENERAL_TIPS, type Suggestion } from '../lib/suggestions';
import { formatDate } from '../lib/format';

const LIFESTYLE_KINDS: EntryKind[] = ['sleep', 'hydration', 'mood', 'activity', 'symptom', 'note'];

const AREA_ICON: Record<string, typeof Moon> = {
  Sleep: Moon,
  Hydration: Droplet,
  Nutrition: Salad,
  Mind: Brain,
  Movement: Activity,
  Cycle: CalendarDays,
  'Check up': Stethoscope,
  Testing: HeartPulse,
};

const TONE_STYLE: Record<Suggestion['tone'], string> = {
  positive: 'bg-sage-100 text-sage-700',
  gentle: 'bg-lavender-100 text-lavender-700',
  attention: 'bg-amber-100 text-amber-700',
};

function SuggestionCard({ s, i }: { s: Suggestion; i: number }) {
  const Icon = AREA_ICON[s.area] ?? Sparkles;
  return (
    <motion.li
      className="card card-pad flex flex-col gap-3"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${TONE_STYLE[s.tone]}`}>
          <Icon size={18} strokeWidth={1.75} aria-hidden />
        </span>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-4">{s.area}</p>
          <h3 className="font-semibold">{s.title}</h3>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-ink-2">{s.body}</p>
      <div className="rounded-2xl bg-lavender-50/70 p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-lavender-700">
          <Info size={13} aria-hidden /> Why you are seeing this
        </p>
        <ul className="mt-1.5 flex flex-col gap-1 text-xs text-ink-2">
          {s.basis.map((b) => (
            <li key={b}>• {b}</li>
          ))}
        </ul>
      </div>
    </motion.li>
  );
}

export default function Lifestyle() {
  const records = useRecords();
  const entries = useJournal();
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const suggestions = buildSuggestions(records, entries);
  const logs = entries.filter((e) => LIFESTYLE_KINDS.includes(e.kind)).slice(0, 8);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Lifestyle" title="Small habits, based on your own data">
        Personal suggestions only appear when you have logged something they can be based on.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.25fr]">
        <Reveal className="card card-pad lg:self-start">
          <h2 className="font-semibold">Log today</h2>
          <p className="muted mb-4">Sleep, water, mood, activity or symptoms. Saved only in this browser.</p>
          <EntryForm kinds={LIFESTYLE_KINDS} />
        </Reveal>

        <section aria-labelledby="for-you" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 id="for-you" className="h3">For you</h2>
            {suggestions.length > 0 && <Pill>{suggestions.length} based on your records</Pill>}
          </div>
          {suggestions.length ? (
            <ul className="flex flex-col gap-4">
              {suggestions.map((s, i) => (
                <SuggestionCard key={s.id} s={s} i={i} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Leaf size={24} strokeWidth={1.75} />} title="No personal suggestions yet">
              Log a few days of sleep, water, mood or activity, or save a test result, and suggestions based on that
              information will appear here. Nothing is guessed.
            </EmptyState>
          )}
        </section>
      </div>

      <Reveal className="card card-pad">
        <section aria-labelledby="weekly">
          <h2 id="weekly" className="font-semibold">This week</h2>
          <p className="muted mb-4">From your own logs. Days without an entry are left empty.</p>
          <WeeklyCharts entries={entries} />
        </section>
      </Reveal>

      <Reveal>
        <section aria-labelledby="general" className="flex flex-col gap-4">
          <div>
            <h2 id="general" className="h3">General wellness tips</h2>
            <p className="muted mt-0.5">General guidance for most adults. Not based on your data.</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GENERAL_TIPS.map((t) => {
              const Icon = AREA_ICON[t.area] ?? Sparkles;
              return (
                <li key={t.title} className="flex gap-3 rounded-3xl border border-line/80 bg-white/70 p-4">
                  <Icon size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-sage-600" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold">{t.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{t.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </Reveal>

      <section aria-labelledby="recent-logs" className="card card-pad">
        <div className="flex items-center justify-between">
          <h2 id="recent-logs" className="font-semibold">Recent logs</h2>
          <Link to="/calendar" className="btn btn-ghost btn-sm">
            <CalendarDays size={14} aria-hidden /> Calendar
          </Link>
        </div>
        {logs.length ? (
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {logs.map((e) => (
              <li key={e.id} className="py-3">
                {editing?.id === e.id ? (
                  <EntryForm kinds={[e.kind]} initial={e} onDone={() => setEditing(null)} />
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-xs text-ink-3">{formatDate(e.date + 'T12:00:00')}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="font-semibold">{KIND_LABEL[e.kind]}</span>{' '}
                      <span className="text-ink-2">{entrySummary(e)}</span>
                    </span>
                    <button type="button" className="btn btn-ghost btn-icon" aria-label={`Edit ${KIND_LABEL[e.kind]} from ${e.date}`} onClick={() => setEditing(e)}>
                      <Pencil size={15} aria-hidden />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted mt-2">Nothing logged yet.</p>
        )}
      </section>

      <SafetyNote compact />
    </div>
  );
}
