import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'motion/react';
import {
  Chart as ChartJS,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { ChartLine, ChevronRight } from 'lucide-react';
import { EmptyState, Notice, PageHeader, Segmented, ToneBadge } from '../components/ui';
import { Reveal } from '../components/Reveal';
import { useRecords, type LumenovaRecord, type OvulationRecord, type UrineRecord } from '../lib/records';
import { formatDate, formatDateTime } from '../lib/format';
import { PARAM_BY_KEY, URINE_PARAMS, levelIndex, type UrineParamKey } from '../lib/urine';
import { PEAK_AT, RISING_AT } from '../lib/ovulation';
import { recordSummary, recordTitle } from '../lib/summary';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Filler);

type Range = '7d' | '30d' | '3m' | 'custom';
const DAY = 86_400_000;

const TONE_COLOUR = { normal: '#3F7A50', borderline: '#8A5B00', flagged: '#A2384B', neutral: '#8B79C9' } as const;

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function useRange(range: Range, from: string, to: string) {
  return useMemo(() => {
    const now = Date.now();
    if (range === 'custom') {
      const f = from ? new Date(from + 'T00:00:00').getTime() : 0;
      const t = to ? new Date(to + 'T23:59:59').getTime() : now;
      return { start: Math.min(f, t), end: Math.max(f, t) };
    }
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 91;
    return { start: startOfDay(new Date(now - (days - 1) * DAY)), end: now };
  }, [range, from, to]);
}

function baseOptions(reduce: boolean, start: number, end: number): ChartOptions<'line'> {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: reduce ? false : { duration: 700, easing: 'easeOutQuart' },
    interaction: { mode: 'nearest', intersect: false },
    layout: { padding: { top: 8, right: 8 } },
    scales: {
      x: {
        type: 'linear',
        // A little breathing room so points at the edges are not clipped.
        min: start - (end - start) * 0.03,
        max: end + (end - start) * 0.03,
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: '#6E7773',
          font: { family: 'Plus Jakarta Sans Variable', size: 11 },
          maxTicksLimit: 6,
          callback: (v) => new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(new Date(Number(v))),
        },
      },
      y: {
        grid: { color: '#EFECF6' },
        border: { display: false },
        ticks: { color: '#6E7773', font: { family: 'Plus Jakarta Sans Variable', size: 11 } },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#28332F',
        padding: 10,
        cornerRadius: 12,
        titleFont: { family: 'Plus Jakarta Sans Variable', weight: 600 },
        bodyFont: { family: 'Plus Jakarta Sans Variable' },
        callbacks: { title: (items) => formatDateTime(new Date(Number(items[0].parsed.x)).toISOString()) },
      },
    },
  };
}

function UrineTrend({ records, start, end }: { records: UrineRecord[]; start: number; end: number }) {
  const reduce = !!useReducedMotion();
  const available = URINE_PARAMS.filter((p) => records.some((r) => r.readings.some((x) => x.key === p.key)));
  const [chosen, setChosen] = useState<UrineParamKey | null>(null);
  const key = chosen && available.some((p) => p.key === chosen) ? chosen : available[0]?.key;

  if (!key) {
    return (
      <EmptyState icon={<ChartLine size={24} strokeWidth={1.75} />} title="No urine readings in this period" action={<Link to="/scan/urine" className="btn btn-primary btn-sm">Start urine test</Link>}>
        Saved urine results will be plotted here.
      </EmptyState>
    );
  }

  const param = PARAM_BY_KEY[key];
  const points = records
    .flatMap((r) => r.readings.filter((x) => x.key === key).map((x) => ({ x: new Date(r.createdAt).getTime(), y: levelIndex(key, x.level), reading: x })))
    .filter((p) => p.y >= 0)
    .sort((a, b) => a.x - b.x);
  const labels = param.levels.map((l) => l.label);

  const data: ChartData<'line'> = {
    datasets: [
      {
        label: param.name,
        data: points.map((p) => ({ x: p.x, y: p.y })),
        borderColor: '#8B79C9',
        backgroundColor: 'rgba(139,121,201,0.12)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 5,
        pointHoverRadius: 7,
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointBackgroundColor: points.map((p) => TONE_COLOUR[p.reading.tone]),
      },
    ],
  };
  const options = baseOptions(reduce, start, end);
  options.scales!.y = {
    ...options.scales!.y,
    min: 0,
    max: labels.length - 1,
    ticks: { ...(options.scales!.y as { ticks: object }).ticks, stepSize: 1, callback: (v) => labels[Number(v)] ?? '' },
  };
  options.plugins!.tooltip!.callbacks!.label = (item) => {
    const p = points[item.dataIndex];
    return ` ${param.name}: ${p.reading.level} (${p.reading.source === 'camera' ? 'camera' : 'entered by you'})`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Urine parameter" className="flex flex-wrap gap-1.5">
        {available.map((p) => (
          <button key={p.key} type="button" role="tab" aria-selected={p.key === key} className="chip" onClick={() => setChosen(p.key)}>
            {p.name}
          </button>
        ))}
      </div>
      <div className="h-64">
        <Line
          aria-label={`${param.name} readings over time, ${points.length} points`}
          role="img" data={data} options={options} />
      </div>
      <p className="text-xs text-ink-3">
        {points.length} reading{points.length === 1 ? '' : 's'} · point colour shows Typical, Borderline or Flagged
      </p>
    </div>
  );
}

function OvulationTrend({ records, start, end }: { records: OvulationRecord[]; start: number; end: number }) {
  const reduce = !!useReducedMotion();
  const withRatio = records.filter((r) => r.ratio !== undefined).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const manualOnly = records.length - withRatio.length;

  if (withRatio.length === 0) {
    return (
      <EmptyState icon={<ChartLine size={24} strokeWidth={1.75} />} title="No T/C ratios in this period" action={<Link to="/scan/ovulation" className="btn btn-primary btn-sm">Start ovulation test</Link>}>
        {manualOnly > 0
          ? `${manualOnly} manual entr${manualOnly === 1 ? 'y has' : 'ies have'} no measured ratio, so ${manualOnly === 1 ? 'it is' : 'they are'} listed in the history below.`
          : 'Camera ovulation results will be plotted here.'}
      </EmptyState>
    );
  }

  const max = Math.max(1.4, ...withRatio.map((r) => r.ratio!)) + 0.1;
  const line = (y: number, colour: string) => ({
    data: [
      { x: start, y },
      { x: end, y },
    ],
    borderColor: colour,
    borderDash: [6, 6],
    borderWidth: 1.5,
    pointRadius: 0,
    pointHoverRadius: 0,
    fill: false,
  });
  const data: ChartData<'line'> = {
    datasets: [
      {
        label: 'T/C ratio',
        data: withRatio.map((r) => ({ x: new Date(r.createdAt).getTime(), y: r.ratio! })),
        borderColor: '#6F5CB2',
        backgroundColor: 'rgba(139,121,201,0.12)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 5,
        pointHoverRadius: 7,
        pointBackgroundColor: '#6F5CB2',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
      },
      { label: `Rising (${RISING_AT})`, ...line(RISING_AT, '#C9A54B') },
      { label: `Peak (${PEAK_AT})`, ...line(PEAK_AT, '#3F7A50') },
    ],
  };
  const options = baseOptions(reduce, start, end);
  options.scales!.y = {
    type: 'linear',
    min: 0,
    max: Math.ceil(max * 5) / 5,
    grid: { color: '#EFECF6' },
    border: { display: false },
    ticks: { color: '#6E7773', font: { family: 'Plus Jakarta Sans Variable', size: 11 }, stepSize: 0.2 },
  };
  options.plugins!.tooltip!.filter = (item) => item.datasetIndex === 0;
  options.plugins!.tooltip!.callbacks!.label = (item) => {
    const r = withRatio[item.dataIndex];
    return ` T/C ${r.ratio!.toFixed(2)} · ${r.category}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-4 text-xs text-ink-3">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 bg-lavender-600" /> T/C ratio</span>
        <span className="flex items-center gap-1.5"><span className="h-0 w-5 border-t-2 border-dashed border-[#C9A54B]" /> Rising at {RISING_AT}</span>
        <span className="flex items-center gap-1.5"><span className="h-0 w-5 border-t-2 border-dashed border-sage-600" /> Peak at {PEAK_AT}</span>
      </div>
      <div className="h-64">
        <Line
          aria-label={`Ovulation T/C ratio over time, ${withRatio.length} points`}
          role="img" data={data} options={options} />
      </div>
      {manualOnly > 0 && <p className="text-xs text-ink-3">{manualOnly} manual entr{manualOnly === 1 ? 'y' : 'ies'} without a ratio not plotted.</p>}
    </div>
  );
}

function History({ records }: { records: LumenovaRecord[] }) {
  const groups = new Map<string, LumenovaRecord[]>();
  for (const r of records) {
    const k = formatDate(r.createdAt);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  if (!records.length) return <p className="muted">No records in this period.</p>;
  return (
    <ol className="flex flex-col gap-5">
      {[...groups.entries()].map(([day, list]) => (
        <li key={day}>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-4">{day}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {list.map((r) => {
              const s = recordSummary(r);
              return (
                <li key={r.id}>
                  <Link to={`/results/${r.id}`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-lavender-50">
                    <span className="w-14 shrink-0 text-xs tabular-nums text-ink-3">
                      {new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date(r.createdAt))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{recordTitle(r)}</span>
                      <span className="block truncate text-xs text-ink-3">{s.text}</span>
                    </span>
                    <ToneBadge tone={s.tone} label={s.label} />
                    <ChevronRight size={16} className="hidden shrink-0 text-ink-4 sm:block" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

export default function Insights() {
  const all = useRecords();
  const [range, setRange] = useState<Range>('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { start, end } = useRange(range, from, to);

  const inRange = all.filter((r) => {
    const t = new Date(r.createdAt).getTime();
    return t >= start && t <= end;
  });
  const urine = inRange.filter((r): r is UrineRecord => r.type === 'urine');
  const ovulation = inRange.filter((r): r is OvulationRecord => r.type === 'ovulation');

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Insights & Trends" title="Your readings over time">
        Built only from the records saved in this browser.
      </PageHeader>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          label="Date range"
          value={range}
          onChange={setRange}
          options={[
            { value: '7d', label: '7 days' },
            { value: '30d', label: '30 days' },
            { value: '3m', label: '3 months' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        {range === 'custom' && (
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="from">From</label>
            <input id="from" type="date" className="input py-2" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-ink-4">to</span>
            <label className="sr-only" htmlFor="to">To</label>
            <input id="to" type="date" className="input py-2" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
      </div>

      {all.length === 0 ? (
        <EmptyState icon={<ChartLine size={24} strokeWidth={1.75} />} title="No records yet" action={<Link to="/scan" className="btn btn-primary">Start a test</Link>}>
          Trends appear once you save results. Nothing here is sample data.
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-2">
            <Reveal className="card card-pad">
              <h2 className="font-semibold">Urine parameters</h2>
              <p className="muted mb-4">Level for the selected pad</p>
              <UrineTrend records={urine} start={start} end={end} />
            </Reveal>
            <Reveal className="card card-pad" delay={0.06}>
              <h2 className="font-semibold">Ovulation T/C ratio</h2>
              <p className="muted mb-4">Test line darkness compared with control</p>
              <OvulationTrend records={ovulation} start={start} end={end} />
            </Reveal>
          </div>
          <Reveal className="card card-pad">
            <h2 className="mb-4 font-semibold">Date wise history</h2>
            <History records={inRange} />
          </Reveal>
          <Notice>Trends help you notice patterns. They are not a diagnosis, and the level cut offs have not been clinically validated.</Notice>
        </>
      )}
    </div>
  );
}
