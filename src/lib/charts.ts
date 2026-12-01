/**
 * Reference colour charts used to match pad colours.
 *
 * Add a manufacturer chart here only with values taken from that kit's own published
 * chart, and set `validated: true` only after the values have been checked against
 * real strips. The default chart is illustrative: it resembles typical charts but is not
 * from any specific kit, so every result matched against it is labelled unvalidated.
 */
export type ChartLevel = { level: 'Negative' | 'Trace' | '1+' | '2+' | '3+'; hex: string };

export type ReferenceChart = {
  id: string;
  name: string;
  manufacturer: string | null;
  validated: boolean;
  source: string;
  pads: { glucose: ChartLevel[]; ketone: ChartLevel[] };
};

export const CHARTS: ReferenceChart[] = [
  {
    id: 'illustrative-v1',
    name: 'Illustrative chart (not validated)',
    manufacturer: null,
    validated: false,
    source: 'Approximate colours resembling common 10 parameter strips. Not from any specific kit.',
    pads: {
      glucose: [
        { level: 'Negative', hex: '#7FCBC4' },
        { level: 'Trace', hex: '#8FC9A0' },
        { level: '1+', hex: '#8DB36B' },
        { level: '2+', hex: '#8A8F3F' },
        { level: '3+', hex: '#6B5A2A' },
      ],
      ketone: [
        { level: 'Negative', hex: '#F2D8C9' },
        { level: 'Trace', hex: '#E9B9B0' },
        { level: '1+', hex: '#D98C93' },
        { level: '2+', hex: '#B85A73' },
        { level: '3+', hex: '#7E2E52' },
      ],
    },
  },
];

export const DEFAULT_CHART_ID = 'illustrative-v1';

export function getChart(id: string = DEFAULT_CHART_ID) {
  return CHARTS.find((c) => c.id === id) ?? CHARTS[0];
}
