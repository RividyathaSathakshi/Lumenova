export type Tone = 'normal' | 'borderline' | 'flagged' | 'neutral';

export type UrineParamKey =
  | 'glucose'
  | 'ketone'
  | 'protein'
  | 'blood'
  | 'leukocytes'
  | 'nitrite'
  | 'ph'
  | 'sg'
  | 'bilirubin'
  | 'urobilinogen';

type LevelDef = { label: string; tone: Tone };

export type UrineParam = {
  key: UrineParamKey;
  name: string;
  short: string;
  what: string;
  levels: LevelDef[];
  camera: boolean;
  /** What a flagged reading may generally relate to. Plain, non diagnostic. */
  flaggedMeaning: string;
};

const graded = (extra: string[] = []): LevelDef[] => [
  { label: 'Negative', tone: 'normal' },
  { label: 'Trace', tone: 'borderline' },
  { label: '1+', tone: 'flagged' },
  { label: '2+', tone: 'flagged' },
  { label: '3+', tone: 'flagged' },
  ...extra.map((label) => ({ label, tone: 'flagged' as Tone })),
];

export const URINE_PARAMS: UrineParam[] = [
  {
    key: 'glucose',
    name: 'Glucose',
    short: 'GLU',
    what: 'Sugar in urine.',
    levels: graded(),
    camera: true,
    flaggedMeaning:
      'Sugar in urine can be linked to raised blood sugar, but a single strip cannot tell you why it is there.',
  },
  {
    key: 'ketone',
    name: 'Ketones',
    short: 'KET',
    what: 'Made when the body burns fat for energy.',
    levels: graded(),
    camera: true,
    flaggedMeaning:
      'Ketones can appear during fasting, low carbohydrate eating, intense exercise, illness, or when blood sugar is high.',
  },
  {
    key: 'protein',
    name: 'Protein',
    short: 'PRO',
    what: 'Protein that has passed into urine.',
    levels: graded(['4+']),
    camera: false,
    flaggedMeaning:
      'Protein can show up after exercise, fever or dehydration, and sometimes with kidney conditions.',
  },
  {
    key: 'blood',
    name: 'Blood',
    short: 'BLD',
    what: 'Traces of red blood cells or haemoglobin.',
    levels: graded(),
    camera: false,
    flaggedMeaning:
      'Blood can come from menstruation, hard exercise, infection or other causes that are worth checking.',
  },
  {
    key: 'leukocytes',
    name: 'Leukocytes',
    short: 'LEU',
    what: 'White blood cells.',
    levels: graded(),
    camera: false,
    flaggedMeaning: 'White blood cells can be a sign of inflammation or infection in the urinary tract.',
  },
  {
    key: 'nitrite',
    name: 'Nitrite',
    short: 'NIT',
    what: 'Produced by some bacteria.',
    levels: [
      { label: 'Negative', tone: 'normal' },
      { label: 'Positive', tone: 'flagged' },
    ],
    camera: false,
    flaggedMeaning: 'A positive nitrite is often linked to certain bacteria and can suggest a urinary infection.',
  },
  {
    key: 'bilirubin',
    name: 'Bilirubin',
    short: 'BIL',
    what: 'A substance processed by the liver.',
    levels: [
      { label: 'Negative', tone: 'normal' },
      { label: '1+', tone: 'flagged' },
      { label: '2+', tone: 'flagged' },
      { label: '3+', tone: 'flagged' },
    ],
    camera: false,
    flaggedMeaning: 'Bilirubin in urine can relate to how the liver or bile ducts are working.',
  },
  {
    key: 'urobilinogen',
    name: 'Urobilinogen',
    short: 'URO',
    what: 'Formed when bilirubin is broken down.',
    levels: [
      { label: '0.2 (normal)', tone: 'normal' },
      { label: '1', tone: 'normal' },
      { label: '2', tone: 'borderline' },
      { label: '4', tone: 'flagged' },
      { label: '8', tone: 'flagged' },
    ],
    camera: false,
    flaggedMeaning: 'Higher urobilinogen can relate to liver function or the breakdown of red blood cells.',
  },
  {
    key: 'ph',
    name: 'pH',
    short: 'pH',
    what: 'How acidic or alkaline urine is.',
    levels: ['5.0', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5'].map((label) => ({ label, tone: 'neutral' as Tone })),
    camera: false,
    flaggedMeaning: '',
  },
  {
    key: 'sg',
    name: 'Specific gravity',
    short: 'SG',
    what: 'How concentrated urine is.',
    levels: ['1.000', '1.005', '1.010', '1.015', '1.020', '1.025', '1.030'].map((label) => ({
      label,
      tone: 'neutral' as Tone,
    })),
    camera: false,
    flaggedMeaning: '',
  },
];

export const PARAM_BY_KEY = Object.fromEntries(URINE_PARAMS.map((p) => [p.key, p])) as Record<
  UrineParamKey,
  UrineParam
>;

export const TONE_LABEL: Record<Tone, string> = {
  normal: 'Typical',
  borderline: 'Borderline',
  flagged: 'Flagged',
  neutral: 'Recorded',
};

export function levelIndex(key: UrineParamKey, label: string) {
  return PARAM_BY_KEY[key].levels.findIndex((l) => l.label === label);
}

export function toneFor(key: UrineParamKey, label: string): Tone {
  return PARAM_BY_KEY[key].levels.find((l) => l.label === label)?.tone ?? 'neutral';
}

export function meaningFor(key: UrineParamKey, tone: Tone) {
  const p = PARAM_BY_KEY[key];
  switch (tone) {
    case 'normal':
      return 'This reading is within the range usually seen on test strips.';
    case 'borderline':
      return `A small amount of ${p.name.toLowerCase()} was seen. This can happen for everyday reasons such as diet, exercise, fasting or a concentrated sample.`;
    case 'flagged':
      return p.flaggedMeaning;
    default:
      return `${p.name} is recorded for your tracking. Strips show a range of values and a single reading says little on its own.`;
  }
}

export function nextStepFor(tone: Tone) {
  switch (tone) {
    case 'normal':
      return 'Nothing to act on from this reading. Keep tracking if you test regularly.';
    case 'borderline':
      return 'Consider repeating the test on another day, following your kit timing, and note anything that may have affected it.';
    case 'flagged':
      return 'Consider repeating the test and sharing the result with a doctor or pharmacist, especially if it stays the same or you feel unwell.';
    default:
      return 'Useful for tracking alongside your other readings.';
  }
}

/**
 * Pad order on a common 10 parameter strip, from the handle end. Used by the
 * homepage illustration only.
 */
export const STRIP_ORDER: UrineParamKey[] = [
  'leukocytes',
  'nitrite',
  'urobilinogen',
  'protein',
  'ph',
  'blood',
  'sg',
  'ketone',
  'bilirubin',
  'glucose',
];

/**
 * Illustrative reference colours for learning on the homepage. They resemble
 * typical charts but are not taken from any specific kit and must not be used
 * to read a real strip.
 */
export const ILLUSTRATIVE_SCALES: Record<UrineParamKey, string[]> = {
  leukocytes: ['#F3EFD6', '#E8DCD5', '#D9C3D2', '#BFA0C2', '#8E6BA3'],
  nitrite: ['#FBF5EE', '#F2C6CF'],
  urobilinogen: ['#F6D5B8', '#F3BFA6', '#EFA996', '#E89283', '#DD7A72'],
  protein: ['#E5E87A', '#D4E07F', '#BFD88C', '#9CC99A', '#7DB7A1', '#5E9F9C'],
  ph: ['#F09A5B', '#F3B45C', '#E5C24F', '#BFC24A', '#93B34E', '#5E9E62', '#2F7E77'],
  blood: ['#F2D27A', '#D9C96C', '#B6B95D', '#8AA453', '#4F7B44'],
  sg: ['#1F5C63', '#3A6E5C', '#5F7E50', '#81894A', '#A09447', '#B79A45', '#C9A040'],
  ketone: ['#F2D8C9', '#E9B9B0', '#D98C93', '#B85A73', '#7E2E52'],
  bilirubin: ['#F4EDD9', '#EAD8C3', '#DDC2AE', '#CBA898'],
  glucose: ['#7FCBC4', '#8FC9A0', '#8DB36B', '#8A8F3F', '#6B5A2A'],
};
