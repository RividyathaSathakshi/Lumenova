import { useReducedMotion } from 'motion/react';
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { addDays, fromDay, today, type JournalEntry } from '../lib/journal';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip);

type Series = { key: string; label: string; unit: string; values: (number | null)[]; kind: 'bar' | 'line'; max?: number };

/** One week of lifestyle values. Days with no entry are gaps, never zero. */
function week(entries: JournalEntry[]) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6));
  const pick = (kind: JournalEntry['kind'], f: (e: JournalEntry) => number | undefined, sum: boolean) =>
    days.map((d) => {
      const v = entries.filter((e) => e.kind === kind && e.date === d).map(f).filter((x): x is number => typeof x === 'number');
      if (!v.length) return null;
      const total = v.reduce((a, b) => a + b, 0);
      return Math.round((sum ? total : total / v.length) * 10) / 10;
    });
  const series: Series[] = [
    { key: 'sleep', label: 'Sleep', unit: 'hours', kind: 'bar', values: pick('sleep', (e) => (e.kind === 'sleep' ? e.hours : undefined), false) },
    { key: 'water', label: 'Water', unit: 'glasses', kind: 'bar', values: pick('hydration', (e) => (e.kind === 'hydration' ? e.glasses : undefined), true) },
    { key: 'activity', label: 'Activity', unit: 'minutes', kind: 'bar', values: pick('activity', (e) => (e.kind === 'activity' ? e.minutes : undefined), true) },
    { key: 'mood', label: 'Mood', unit: 'out of 5', kind: 'line', max: 5, values: pick('mood', (e) => (e.kind === 'mood' ? e.mood : undefined), false) },
    { key: 'stress', label: 'Stress', unit: 'out of 5', kind: 'line', max: 5, values: pick('mood', (e) => (e.kind === 'mood' ? e.stress : undefined), false) },
    { key: 'energy', label: 'Energy', unit: 'out of 5', kind: 'line', max: 5, values: pick('mood', (e) => (e.kind === 'mood' ? e.energy : undefined), false) },
  ];
  const labels = days.map((d) => new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(fromDay(d)));
  return { labels, series: series.filter((s) => s.values.some((v) => v !== null)) };
}

export function WeeklyCharts({ entries }: { entries: JournalEntry[] }) {
  const reduce = !!useReducedMotion();
  const { labels, series } = week(entries);
  if (!series.length) return <p className="muted">Graphs appear here once you log sleep, water, mood or activity this week.</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {series.map((s) => {
        const data = {
          labels,
          datasets: [
            {
              label: s.label,
              data: s.values,
              backgroundColor: '#BCAEE3',
              borderColor: '#6B59AC',
              borderRadius: 6,
              borderWidth: s.kind === 'line' ? 2.5 : 0,
              pointRadius: 4,
              spanGaps: false,
            },
          ],
        };
        const options = {
          responsive: true,
          maintainAspectRatio: false,
          animation: reduce ? (false as const) : undefined,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#5C6461', font: { size: 10 } } },
            y: { beginAtZero: true, max: s.max, ticks: { color: '#5C6461', font: { size: 10 }, precision: 0 }, grid: { color: '#EFECF6' } },
          },
        };
        const logged = s.values.filter((v) => v !== null).length;
        const label = `${s.label} this week in ${s.unit}, ${logged} of 7 days logged`;
        return (
          <figure key={s.key} className="rounded-2xl border border-line p-3">
            <figcaption className="flex items-baseline justify-between text-sm font-semibold">
              {s.label} <span className="text-[11px] font-normal text-ink-3">{s.unit} · {logged}/7 days</span>
            </figcaption>
            <div className="mt-2 h-32">
              {s.kind === 'bar' ? <Bar data={data} options={options} aria-label={label} role="img" /> : <Line data={data} options={options} aria-label={label} role="img" />}
            </div>
          </figure>
        );
      })}
    </div>
  );
}
