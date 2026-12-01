import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'motion/react';
import { Chart as ChartJS, Filler, LinearScale, LineElement, PointElement, Tooltip, type ChartOptions } from 'chart.js';
import { Line } from 'react-chartjs-2';
import { ChartLine } from 'lucide-react';
import type { LumenovaRecord, OvulationRecord, UrineRecord } from '../lib/records';
import { PARAM_BY_KEY, levelIndex, type UrineParamKey } from '../lib/urine';
import { PEAK_AT, RISING_AT } from '../lib/ovulation';
import { formatDateTime } from '../lib/format';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Filler);

const DAY = 86_400_000;
const FONT = { family: 'Plus Jakarta Sans Variable', size: 11 };
const TONE_COLOUR = { normal: '#3F7A50', borderline: '#8A5B00', flagged: '#A2384B', neutral: '#8B79C9' } as const;
const OVU_LEVELS = ['Low', 'Rising', 'Peak'] as const;

type Pt = { x: number; y: number; current: boolean; colour: string; label: string };

function options(pts: Pt[], y: ChartOptions<'line'>['scales'], reduce: boolean): ChartOptions<'line'> {
  const xs = pts.map((p) => p.x);
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  const pad = Math.max((max - min) * 0.06, 2 * DAY);
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: reduce ? false : { duration: 800, easing: 'easeOutQuart' },
    interaction: { mode: 'nearest', intersect: false },
    scales: {
      x: {
        type: 'linear',
        min: min - pad,
        max: max + pad,
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: '#6E7773',
          font: FONT,
          maxTicksLimit: 5,
          callback: (v) => new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(new Date(Number(v))),
        },
      },
      ...y,
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#28332F',
        padding: 10,
        cornerRadius: 12,
        filter: (i) => i.datasetIndex === 0,
        callbacks: {
          title: (items) => formatDateTime(new Date(Number(items[0].parsed.x)).toISOString()),
          label: (item) => ` ${pts[item.dataIndex].label}${pts[item.dataIndex].current ? ' (this result)' : ''}`,
        },
      },
    },
  };
}

function dataset(pts: Pt[]) {
  return {
    data: pts.map((p) => ({ x: p.x, y: p.y })),
    borderColor: '#8B79C9',
    backgroundColor: 'rgba(139,121,201,0.12)',
    fill: true,
    tension: 0.35,
    borderWidth: 2.5,
    pointRadius: pts.map((p) => (p.current ? 8 : 4.5)),
    pointHoverRadius: pts.map((p) => (p.current ? 9 : 6)),
    pointBackgroundColor: pts.map((p) => p.colour),
    pointBorderColor: pts.map((p) => (p.current ? '#28332F' : '#fff')),
    pointBorderWidth: pts.map((p) => (p.current ? 3 : 2)),
  };
}

function UrineHistory({ record, all }: { record: UrineRecord; all: UrineRecord[] }) {
  const reduce = !!useReducedMotion();
  const keys = record.readings.map((r) => r.key);
  const [key, setKey] = useState<UrineParamKey>(keys[0]);
  const param = PARAM_BY_KEY[key];
  const pts: Pt[] = all
    .flatMap((r) =>
      r.readings
        .filter((x) => x.key === key)
        .map((x) => ({
          x: new Date(r.createdAt).getTime(),
          y: levelIndex(key, x.level),
          current: r.id === record.id,
          colour: TONE_COLOUR[x.tone],
          label: `${param.name} ${x.level}`,
        })),
    )
    .filter((p) => p.y >= 0)
    .sort((a, b) => a.x - b.x);
  const labels = param.levels.map((l) => l.label);

  return (
    <div className="flex flex-col gap-4">
      {keys.length > 1 && (
        <div role="tablist" aria-label="Parameter to plot" className="flex flex-wrap gap-1.5">
          {keys.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={k === key} className="chip" onClick={() => setKey(k)}>
              {PARAM_BY_KEY[k].name}
            </button>
          ))}
        </div>
      )}
      <div className="h-56">
        <Line
          aria-label={`${param.name} across your saved results, ${pts.length} point${pts.length === 1 ? '' : 's'}`}
          role="img"
          data={{ datasets: [dataset(pts)] }}
          options={options(pts, {
            y: {
              min: 0,
              max: labels.length - 1,
              grid: { color: '#EFECF6' },
              border: { display: false },
              ticks: { color: '#6E7773', font: FONT, stepSize: 1, callback: (v) => labels[Number(v)]?.replace(' (normal)', '') ?? '' },
            },
          }, reduce)}
        />
      </div>
    </div>
  );
}

function OvulationHistory({ record, all }: { record: OvulationRecord; all: OvulationRecord[] }) {
  const reduce = !!useReducedMotion();
  const byRatio = record.ratio !== undefined;
  const pts: Pt[] = all
    .filter((r) => (byRatio ? r.ratio !== undefined : true))
    .map((r) => ({
      x: new Date(r.createdAt).getTime(),
      y: byRatio ? r.ratio! : OVU_LEVELS.indexOf(r.category),
      current: r.id === record.id,
      colour: r.category === 'Peak' ? '#3F7A50' : r.category === 'Rising' ? '#8A5B00' : '#8B79C9',
      label: byRatio ? `T/C ${r.ratio!.toFixed(2)} · ${r.category}` : r.category,
    }))
    .sort((a, b) => a.x - b.x);
  const xs = pts.map((p) => p.x);
  const span = [Math.min(...xs) - 3 * DAY, Math.max(...xs) + 3 * DAY];
  const ref = (y: number, colour: string) => ({
    data: [{ x: span[0], y }, { x: span[1], y }],
    borderColor: colour,
    borderDash: [6, 6],
    borderWidth: 1.5,
    pointRadius: 0,
    pointHoverRadius: 0,
    fill: false,
  });
  const max = byRatio ? Math.ceil((Math.max(1.4, ...pts.map((p) => p.y)) + 0.1) * 5) / 5 : 2;

  return (
    <div className="flex flex-col gap-3">
      {byRatio && (
        <div className="flex flex-wrap gap-4 text-xs text-ink-3">
          <span className="flex items-center gap-1.5"><span className="h-0 w-5 border-t-2 border-dashed border-[#C9A54B]" /> Rising at {RISING_AT}</span>
          <span className="flex items-center gap-1.5"><span className="h-0 w-5 border-t-2 border-dashed border-sage-600" /> Peak at {PEAK_AT}</span>
        </div>
      )}
      <div className="h-56">
        <Line
          aria-label={`Ovulation ${byRatio ? 'T/C ratio' : 'category'} across your saved results, ${pts.length} points`}
          role="img"
          data={{ datasets: byRatio ? [dataset(pts), ref(RISING_AT, '#C9A54B'), ref(PEAK_AT, '#3F7A50')] : [dataset(pts)] }}
          options={options(pts, {
            y: {
              min: 0,
              max,
              grid: { color: '#EFECF6' },
              border: { display: false },
              ticks: byRatio
                ? { color: '#6E7773', font: FONT, stepSize: 0.2 }
                : { color: '#6E7773', font: FONT, stepSize: 1, callback: (v) => OVU_LEVELS[Number(v)] ?? '' },
            },
          }, reduce)}
        />
      </div>
      {byRatio && all.some((r) => r.ratio === undefined) && (
        <p className="text-xs text-ink-3">Manual entries without a measured ratio are not plotted here.</p>
      )}
    </div>
  );
}

/** Graph of the user's own saved history, with the current result highlighted. */
export function HistoryChart({ record, records }: { record: LumenovaRecord; records: LumenovaRecord[] }) {
  const sameType = records.filter((r) => r.type === record.type);
  const count = sameType.length;
  return (
    <div className="flex flex-col gap-3">
      {record.type === 'urine' ? (
        record.readings.length ? (
          <UrineHistory record={record} all={sameType as UrineRecord[]} />
        ) : null
      ) : (
        <OvulationHistory record={record} all={sameType as OvulationRecord[]} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-3">
          {count <= 1
            ? 'This is your first saved result of this type. The graph grows as you save more.'
            : `${count} saved ${record.type} results · the outlined point is this result`}
        </p>
        <Link to="/insights" className="btn btn-ghost btn-sm">
          <ChartLine size={14} aria-hidden /> All trends
        </Link>
      </div>
    </div>
  );
}
