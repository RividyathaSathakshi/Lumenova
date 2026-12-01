export type OvulationCategory = 'Low' | 'Rising' | 'Peak';

/** Thresholds from the existing implementation. Not clinically validated. */
export const RISING_AT = 0.8;
export const PEAK_AT = 1.0;

export function categoryFor(ratio: number): OvulationCategory {
  if (ratio >= PEAK_AT) return 'Peak';
  if (ratio >= RISING_AT) return 'Rising';
  return 'Low';
}

export const OVULATION_INFO: Record<
  OvulationCategory,
  { tone: 'neutral' | 'borderline' | 'normal'; meaning: string; next: string; short: string }
> = {
  Low: {
    tone: 'neutral',
    short: 'Test line lighter than control',
    meaning: 'The test line is clearly lighter than the control line. This usually means LH is at its everyday level.',
    next: 'Keep testing at a similar time each day, as your kit suggests, until you see the line darken.',
  },
  Rising: {
    tone: 'borderline',
    short: 'Test line nearly as dark as control',
    meaning: 'The test line is nearly as dark as the control line. Your LH surge may be starting.',
    next: 'Consider testing again within 12 to 24 hours, or as often as your kit recommends.',
  },
  Peak: {
    tone: 'normal',
    short: 'Test line as dark as or darker than control',
    meaning:
      'The test line is as dark as or darker than the control line. This is usually read as an LH surge, and ovulation often follows within about one to two days. These are generally considered the best days to try.',
    next: 'If you are trying to conceive, these are the days many people choose. Ovulation tests are not a form of contraception.',
  },
};
