import type { LumenovaRecord } from './records';
import { OVULATION_INFO } from './ovulation';
import { PARAM_BY_KEY, type Tone } from './urine';

const rank: Record<Tone, number> = { flagged: 3, borderline: 2, normal: 1, neutral: 0 };

export function recordTitle(r: LumenovaRecord) {
  return r.type === 'urine' ? 'Urine test' : 'Ovulation test';
}

export function recordSummary(r: LumenovaRecord): { text: string; tone: Tone; label?: string } {
  if (r.type === 'ovulation') {
    const info = OVULATION_INFO[r.category];
    return {
      text: r.ratio !== undefined ? `T/C ratio ${r.ratio.toFixed(2)}` : info.short,
      tone: info.tone,
      label: r.category,
    };
  }
  if (r.readings.length === 0) return { text: 'No readings', tone: 'neutral' };
  const top = [...r.readings].sort((a, b) => rank[b.tone] - rank[a.tone])[0];
  const text = r.readings
    .slice(0, 3)
    .map((x) => `${PARAM_BY_KEY[x.key].name} ${x.level}`)
    .join(' · ');
  const more = r.readings.length > 3 ? ` · +${r.readings.length - 3}` : '';
  return { text: text + more, tone: top.tone };
}

/** Plain text summary used for CSV, PDF and opt in Ask Lumenova context. */
export function recordPlainText(r: LumenovaRecord) {
  const when = new Date(r.createdAt).toISOString();
  if (r.type === 'ovulation') {
    const parts = [`Ovulation test on ${when}`, `category ${r.category}`];
    if (r.ratio !== undefined) parts.push(`T/C ratio ${r.ratio.toFixed(2)}`);
    parts.push(`entered by ${r.method === 'camera' ? 'camera' : 'hand'}`);
    return parts.join(', ');
  }
  const readings = r.readings
    .map((x) => `${PARAM_BY_KEY[x.key].name} ${x.level} (${x.source === 'camera' ? 'camera' : 'entered by hand'})`)
    .join('; ');
  return `Urine test on ${when}: ${readings || 'no readings'}`;
}
