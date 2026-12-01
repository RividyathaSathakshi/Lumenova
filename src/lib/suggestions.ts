import type { JournalEntry } from './journal';
import { daysBetween, today, toDay } from './journal';
import type { LumenovaRecord, OvulationRecord, UrineRecord } from './records';
import { PARAM_BY_KEY, type UrineParamKey } from './urine';

export type Suggestion = {
  id: string;
  area: 'Sleep' | 'Hydration' | 'Nutrition' | 'Mind' | 'Movement' | 'Cycle' | 'Check up';
  tone: 'positive' | 'gentle' | 'attention';
  title: string;
  body: string;
  /** Plain statements of the recorded data that prompted this suggestion. */
  basis: string[];
};

const within = (date: string, days: number) => daysBetween(date, today()) <= days && daysBetween(date, today()) >= 0;
const recDay = (r: LumenovaRecord) => toDay(new Date(r.createdAt));
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

function of<K extends JournalEntry['kind']>(entries: JournalEntry[], kind: K, days: number) {
  return entries.filter((e): e is Extract<JournalEntry, { kind: K }> => e.kind === kind && within(e.date, days));
}

function latestReading(records: LumenovaRecord[], key: UrineParamKey, days: number) {
  for (const r of records) {
    if (r.type !== 'urine' || !within(recDay(r), days)) continue;
    const x = (r as UrineRecord).readings.find((y) => y.key === key);
    if (x) return { record: r, reading: x };
  }
  return null;
}

function symptomCount(entries: JournalEntry[], name: string, days: number) {
  return of(entries, 'symptom', days).filter((e) => e.symptoms.includes(name)).length;
}

export function buildSuggestions(records: LumenovaRecord[], entries: JournalEntry[]): Suggestion[] {
  const out: Suggestion[] = [];

  // Sleep
  const sleep = of(entries, 'sleep', 7);
  const sleepAvg = sleep.length >= 3 ? avg(sleep.map((s) => s.hours)) : null;
  if (sleepAvg !== null) {
    const basis = [`${sleep.length} sleep logs in the last 7 days, averaging ${fmt(sleepAvg)} hours`];
    if (sleepAvg < 7) {
      out.push({
        id: 'sleep-low',
        area: 'Sleep',
        tone: 'gentle',
        title: 'A little more rest could help',
        body: 'Most adults feel best with 7 to 9 hours. A regular bedtime, a dim screen free hour before sleep and a cool, dark room can make it easier.',
        basis,
      });
    } else if (sleepAvg <= 9) {
      out.push({ id: 'sleep-ok', area: 'Sleep', tone: 'positive', title: 'Your sleep looks steady', body: 'Keeping a similar sleep and wake time, even on weekends, helps maintain it.', basis });
    }
  }

  // Hydration
  const water = of(entries, 'hydration', 7);
  const waterAvg = water.length >= 3 ? avg(water.map((w) => w.glasses)) : null;
  const sg = latestReading(records, 'sg', 14);
  const concentrated = sg && Number(sg.reading.level) >= 1.025;
  if ((waterAvg !== null && waterAvg < 6) || concentrated) {
    const basis: string[] = [];
    if (waterAvg !== null && waterAvg < 6) basis.push(`${water.length} hydration logs this week, averaging ${fmt(waterAvg)} glasses a day`);
    if (concentrated) basis.push(`Specific gravity ${sg!.reading.level} on ${new Date(sg!.record.createdAt).toLocaleDateString()}, a concentrated sample`);
    out.push({
      id: 'water-low',
      area: 'Hydration',
      tone: 'gentle',
      title: 'Spread water through your day',
      body: 'Keeping a bottle nearby and having a glass with each meal is an easy habit. Needs vary with heat, activity and health, so follow any fluid advice from your doctor.',
      basis,
    });
  } else if (waterAvg !== null && waterAvg >= 8) {
    out.push({ id: 'water-ok', area: 'Hydration', tone: 'positive', title: 'Good hydration habit', body: 'You are logging regular drinks. Keep it up, especially on warm or active days.', basis: [`Averaging ${fmt(waterAvg)} glasses a day across ${water.length} logs this week`] });
  }

  // Ketones
  const ket = latestReading(records, 'ketone', 14);
  if (ket && ket.reading.tone !== 'normal' && ket.reading.tone !== 'neutral') {
    out.push({
      id: 'ketone',
      area: 'Nutrition',
      tone: 'attention',
      title: 'Regular meals and fluids',
      body: 'Ketones can rise with fasting, very low carbohydrate eating or hard exercise. Regular balanced meals and fluids are general healthy habits. If ketones keep showing up, or you feel unwell, talk to a doctor.',
      basis: [`Ketones ${ket.reading.level} on ${new Date(ket.record.createdAt).toLocaleDateString()} (${ket.reading.source === 'camera' ? 'camera scan' : 'entered by you'})`],
    });
  }

  // Glucose
  const glu = latestReading(records, 'glucose', 30);
  if (glu && glu.reading.tone === 'flagged') {
    const basis = [`Glucose ${glu.reading.level} on ${new Date(glu.record.createdAt).toLocaleDateString()}`];
    const thirsty = symptomCount(entries, 'Very thirsty', 14);
    const often = symptomCount(entries, 'Needing to urinate often', 14);
    if (thirsty) basis.push(`"Very thirsty" logged ${thirsty} time${thirsty === 1 ? '' : 's'} in 14 days`);
    if (often) basis.push(`"Needing to urinate often" logged ${often} time${often === 1 ? '' : 's'} in 14 days`);
    out.push({
      id: 'glucose',
      area: 'Check up',
      tone: 'attention',
      title: 'Share your glucose readings with a doctor',
      body: 'A strip cannot tell why glucose appears in urine. A doctor can check with proper tests. Do not change any medicine or diet plan based on strip readings alone.',
      basis,
    });
  }

  // Urinary pads or symptoms
  const urinaryKeys: UrineParamKey[] = ['nitrite', 'leukocytes', 'blood', 'protein'];
  const urinary = urinaryKeys.map((k) => latestReading(records, k, 30)).filter((x) => x && x.reading.tone === 'flagged');
  const burning = symptomCount(entries, 'Burning when urinating', 7);
  if (urinary.length || burning) {
    const basis = urinary.map((x) => `${PARAM_BY_KEY[x!.reading.key].name} ${x!.reading.level} on ${new Date(x!.record.createdAt).toLocaleDateString()}`);
    if (burning) basis.push(`"Burning when urinating" logged ${burning} time${burning === 1 ? '' : 's'} this week`);
    out.push({
      id: 'urinary',
      area: 'Check up',
      tone: 'attention',
      title: 'Consider a check up',
      body: 'These readings or symptoms are worth showing to a doctor or pharmacist, who can test properly. Seek care quickly if you have fever, back pain or feel unwell.',
      basis,
    });
  }

  // Mood and stress
  const mood = of(entries, 'mood', 7);
  if (mood.length >= 3) {
    const stressAvg = avg(mood.map((m) => m.stress));
    const moodAvg = avg(mood.map((m) => m.mood));
    if (stressAvg >= 3.5) {
      out.push({
        id: 'stress',
        area: 'Mind',
        tone: 'gentle',
        title: 'Make room for short breaks',
        body: 'A few minutes of slow breathing, a short walk outside or time with someone you trust can ease stress. Small, regular breaks often help more than one long one.',
        basis: [`Stress averaging ${fmt(stressAvg)} out of 5 across ${mood.length} entries this week`],
      });
    }
    if (moodAvg <= 2) {
      out.push({
        id: 'mood',
        area: 'Mind',
        tone: 'attention',
        title: 'You do not have to manage low mood alone',
        body: 'Talking to someone you trust can help. If low mood lasts more than two weeks, or you have thoughts of harming yourself, please contact a doctor or a local helpline straight away.',
        basis: [`Mood averaging ${fmt(moodAvg)} out of 5 across ${mood.length} entries this week`],
      });
    }
  }

  // Tiredness with short sleep
  const tired = symptomCount(entries, 'Tiredness', 7);
  if (tired >= 2 && sleepAvg !== null && sleepAvg < 7) {
    out.push({
      id: 'tired',
      area: 'Sleep',
      tone: 'gentle',
      title: 'Tiredness and short sleep may be linked',
      body: 'Try protecting a consistent sleep window for a week and see whether tiredness eases. If it continues despite good sleep, mention it to a doctor.',
      basis: [`"Tiredness" logged ${tired} times this week`, `Sleep averaging ${fmt(sleepAvg)} hours`],
    });
  }

  // Activity
  const act = of(entries, 'activity', 7);
  if (act.length >= 2) {
    const total = act.reduce((a, b) => a + b.minutes, 0);
    out.push(
      total < 150
        ? { id: 'move', area: 'Movement', tone: 'gentle', title: 'Add a few short walks', body: 'General guidance suggests about 150 minutes of moderate activity a week. Ten minute walks after meals add up quickly.', basis: [`${total} active minutes logged in the last 7 days`] }
        : { id: 'move-ok', area: 'Movement', tone: 'positive', title: 'You are moving well this week', body: 'You have reached the commonly suggested 150 minutes. Mixing in some strength work twice a week is a nice addition.', basis: [`${total} active minutes logged in the last 7 days`] },
    );
  }

  // Ovulation
  const opk = records.find((r): r is OvulationRecord => r.type === 'ovulation' && within(recDay(r), 3));
  if (opk && opk.category !== 'Low') {
    out.push({
      id: 'opk',
      area: 'Cycle',
      tone: 'gentle',
      title: opk.category === 'Peak' ? 'Your recent test showed a Peak' : 'Your LH may be rising',
      body:
        opk.category === 'Peak'
          ? 'Ovulation often follows an LH surge within about one to two days. If you are trying to conceive, many people choose these days. OPKs are not contraception.'
          : 'Testing again in 12 to 24 hours, as your kit suggests, can help you see when the surge peaks.',
      basis: [`Ovulation test ${opk.category}${opk.ratio !== undefined ? ` (T/C ${opk.ratio.toFixed(2)})` : ''} on ${new Date(opk.createdAt).toLocaleDateString()}`],
    });
  }

  return out;
}

export const GENERAL_TIPS: { area: string; title: string; body: string }[] = [
  { area: 'Hydration', title: 'Drink regularly', body: 'Water with meals and between them suits most people. Needs rise in heat and with activity.' },
  { area: 'Sleep', title: 'Keep a steady rhythm', body: 'Going to bed and waking at similar times supports better sleep for most adults.' },
  { area: 'Movement', title: 'Move most days', body: 'Around 150 minutes of moderate activity a week, such as brisk walking, is a common guideline.' },
  { area: 'Nutrition', title: 'Balanced, regular meals', body: 'Vegetables, whole grains, protein and regular mealtimes help keep energy steady.' },
  { area: 'Mind', title: 'Short pauses', body: 'A few slow breaths or a short walk can reset a stressful moment.' },
  { area: 'Testing', title: 'Follow your kit', body: 'Use test strips at the time and in the way your kit leaflet describes, for the most reliable reading.' },
];
