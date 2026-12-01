import { addDays, daysBetween, type Day, type JournalEntry } from './journal';

export type CycleEstimate = {
  starts: Day[];
  averageLength: number;
  basedOn: 'history' | 'default';
  nextPeriod: Day;
  ovulation: Day;
  fertileStart: Day;
  fertileEnd: Day;
};

/** First day of each run of period days. */
export function periodStarts(entries: JournalEntry[]): Day[] {
  const days = [...new Set(entries.filter((e) => e.kind === 'period' && e.flow !== 'spotting').map((e) => e.date))].sort();
  return days.filter((d, i) => i === 0 || daysBetween(days[i - 1], d) > 2);
}

/**
 * A simple calendar estimate. It assumes ovulation about 14 days before the
 * next period. Real cycles vary; the result is always shown as an estimate.
 */
export function estimateCycle(entries: JournalEntry[]): CycleEstimate | null {
  const starts = periodStarts(entries);
  if (!starts.length) return null;
  const gaps = starts
    .slice(1)
    .map((d, i) => daysBetween(starts[i], d))
    .filter((g) => g >= 21 && g <= 45)
    .slice(-6);
  const averageLength = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : 28;
  const last = starts[starts.length - 1];
  const nextPeriod = addDays(last, averageLength);
  const ovulation = addDays(nextPeriod, -14);
  return {
    starts,
    averageLength,
    basedOn: gaps.length ? 'history' : 'default',
    nextPeriod,
    ovulation,
    fertileStart: addDays(ovulation, -5),
    fertileEnd: addDays(ovulation, 1),
  };
}
