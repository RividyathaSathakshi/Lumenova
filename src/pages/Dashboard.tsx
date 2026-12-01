import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ChartLine, ChevronRight, ClipboardPen, Droplets, FlaskConical, MessageCircle, NotebookPen } from 'lucide-react';
import { useRecords, type LumenovaRecord } from '../lib/records';
import { recordSummary, recordTitle } from '../lib/summary';
import { greeting, relativeDay } from '../lib/format';
import { EmptyState, ToneBadge } from '../components/ui';
import { OvulationStripArt, UrineStripArt } from '../components/illustrations';
import { Sparkline } from '../components/Sparkline';
import { levelIndex } from '../lib/urine';

const ease = [0.22, 1, 0.36, 1] as const;

function StartCard({
  to,
  title,
  body,
  art,
  Icon,
  delay,
}: {
  to: string;
  title: string;
  body: string;
  art: React.ReactNode;
  Icon: typeof FlaskConical;
  delay: number;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay, ease }}>
      <Link
        to={to}
        className="card group flex h-full flex-col overflow-hidden transition-shadow duration-300 hover:shadow-lift"
      >
        <div className="bg-gradient-to-b from-lavender-50 to-white px-6 pb-2 pt-8">{art}</div>
        <div className="flex items-center gap-4 p-5 sm:p-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lavender-600 text-white">
            <Icon size={20} strokeWidth={1.75} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{title}</p>
            <p className="muted">{body}</p>
          </div>
          <ArrowRight
            size={20}
            className="shrink-0 text-lavender-600 transition-transform duration-300 group-hover:translate-x-1"
            aria-hidden
          />
        </div>
      </Link>
    </motion.div>
  );
}

function RecentItem({ r }: { r: LumenovaRecord }) {
  const s = recordSummary(r);
  const Icon = r.type === 'urine' ? FlaskConical : Droplets;
  return (
    <li>
      <Link
        to={`/results/${r.id}`}
        className="flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-lavender-50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lavender-50 text-lavender-600">
          <Icon size={18} strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            {recordTitle(r)} <span className="font-normal text-ink-3">· {relativeDay(r.createdAt)}</span>
          </p>
          <p className="truncate text-xs text-ink-3">{s.text}</p>
        </div>
        <ToneBadge tone={s.tone} label={s.label} />
        <ChevronRight size={16} className="hidden shrink-0 text-ink-4 sm:block" aria-hidden />
      </Link>
    </li>
  );
}

function TrendPreview({ records }: { records: LumenovaRecord[] }) {
  const ratios = records
    .filter((r): r is Extract<LumenovaRecord, { type: 'ovulation' }> => r.type === 'ovulation' && r.ratio !== undefined)
    .slice(0, 12)
    .reverse()
    .map((r) => r.ratio!);
  const glucose = records
    .flatMap((r) => (r.type === 'urine' ? r.readings.filter((x) => x.key === 'glucose') : []))
    .slice(0, 12)
    .reverse()
    .map((g) => levelIndex('glucose', g.level));

  const series =
    ratios.length >= 2
      ? { label: 'Ovulation T/C ratio', values: ratios, min: 0, max: Math.max(1.4, ...ratios), last: ratios[ratios.length - 1].toFixed(2) }
      : glucose.length >= 2
        ? { label: 'Glucose level', values: glucose, min: 0, max: 4, last: ['Negative', 'Trace', '1+', '2+', '3+'][glucose[glucose.length - 1]] }
        : null;

  return (
    <div className="card card-pad flex h-full flex-col">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Trend preview</p>
        <Link to="/insights" className="btn btn-ghost btn-sm">
          Insights <ChevronRight size={14} aria-hidden />
        </Link>
      </div>
      {series ? (
        <>
          <p className="muted mt-1">
            {series.label}, last {series.values.length} readings
          </p>
          <Sparkline values={series.values} min={series.min} max={series.max} className="mt-4 h-20 w-full" label={`${series.label} trend`} />
          <p className="mt-3 text-sm">
            Latest: <span className="font-semibold">{series.last}</span>
          </p>
        </>
      ) : (
        <div className="mt-4 flex flex-1 flex-col items-start justify-center gap-2 rounded-2xl bg-lavender-50/70 p-5">
          <ChartLine size={20} className="text-lavender-500" aria-hidden />
          <p className="text-sm text-ink-2">Your trend appears after two or more readings of the same test.</p>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const records = useRecords();
  const recent = records.slice(0, 4);

  return (
    <div className="flex flex-col gap-8">
      <motion.header initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
        <p className="eyebrow">Dashboard</p>
        <h1 className="h1 mt-2">{records.length ? `${greeting()}.` : 'Welcome to Lumenova.'}</h1>
        <p className="lead mt-2">
          {records.length
            ? 'What would you like to check today?'
            : 'Start with a test strip. Your results will be saved privately in this browser.'}
        </p>
      </motion.header>

      <section aria-label="Start a test" className="grid gap-5 md:grid-cols-2">
        <StartCard
          to="/scan/urine"
          title="Start Urine Test"
          body="Glucose and ketones from a photo"
          art={<UrineStripArt className="w-full" />}
          Icon={FlaskConical}
          delay={0.05}
        />
        <StartCard
          to="/scan/ovulation"
          title="Start Ovulation Test"
          body="LH test line compared with control"
          art={<OvulationStripArt className="w-full" />}
          Icon={Droplets}
          delay={0.12}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="recent-title" className="card card-pad">
          <div className="flex items-center justify-between">
            <h2 id="recent-title" className="font-semibold">
              Recent activity
            </h2>
            {records.length > 0 && (
              <Link to="/records" className="btn btn-ghost btn-sm">
                All records <ChevronRight size={14} aria-hidden />
              </Link>
            )}
          </div>
          {recent.length ? (
            <ul className="-mx-3 mt-2 flex flex-col">
              {recent.map((r) => (
                <RecentItem key={r.id} r={r} />
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <EmptyState icon={<NotebookPen size={24} strokeWidth={1.75} />} title="No activity yet">
                Results you save will appear here.{' '}
                <Link to="/scan/manual" className="font-semibold text-lavender-700 underline-offset-4 hover:underline">
                  Or enter a reading by hand.
                </Link>
              </EmptyState>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-5">
          <TrendPreview records={records} />
          <Link
            to="/ask"
            className="card card-pad group flex items-center gap-4 bg-gradient-to-br from-white to-lavender-50 transition-shadow duration-300 hover:shadow-lift"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-700">
              <MessageCircle size={20} strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Ask Lumenova</p>
              <p className="muted">Questions in English, ಕನ್ನಡ or हिन्दी</p>
            </div>
            <ArrowRight size={18} className="text-lavender-600 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
          <Link to="/scan/manual" className="btn btn-secondary">
            <ClipboardPen size={16} aria-hidden /> Enter a result manually
          </Link>
        </div>
      </div>
    </div>
  );
}
