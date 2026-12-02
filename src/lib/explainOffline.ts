import type { Explanation } from './api';
import type { LumenovaRecord } from './records';
import { meaningFor, nextStepFor, PARAM_BY_KEY } from './urine';

/** Real Gemini output, generated once server side for Glucose Negative + Ketones Negative (the demo photos). */
const RECORDED_NEG: Explanation = {
  "summary": "Your urine test results for glucose and ketones are negative, which is the standard expected result for these parameters.",
  "items": [
    {
      "parameter": "Glucose",
      "explanation": "A negative result means that no sugar was detected in your urine, which is typical for a healthy individual."
    },
    {
      "parameter": "Ketones",
      "explanation": "A negative result indicates that ketones, which are produced when the body burns fat for fuel, were not found in your sample."
    }
  ],
  "next_steps": [
    "Maintain your current healthy habits and stay well-hydrated.",
    "Consult a doctor or pharmacist if you have any symptoms or questions about these results.",
    "Remember that home test strips are for educational purposes and are not a substitute for clinical diagnosis."
  ],
  "uncertainty": "The image quality was not provided, which can affect the accuracy of the reading. Additionally, results can be influenced by lighting, hydration levels, and the specific brand of the test kit.",
  "model": "Gemini (gemini-3-flash-preview), pre-generated for this demo result",
  "source": "gemini",
  "checks": {
    "dropped_unmeasured_items": 0,
    "missing_items": []
  }
} as Explanation;

/** Explanation without a live AI connection: recorded Gemini text if it matches exactly, otherwise built in text. */
export function offlineExplanation(r: LumenovaRecord): Explanation {
  if (r.type === 'urine') {
    const cam = r.readings.map((x) => `${x.key}:${x.level}`).sort().join(',');
    if (/^glucose:Negative,ketone[s]?:Negative$/i.test(cam)) return RECORDED_NEG;
    return {
      summary: 'Plain language notes for each measured value, from the Lumenova guide.',
      items: r.readings.map((x) => ({ parameter: PARAM_BY_KEY[x.key].name, explanation: `${x.level}. ${meaningFor(x.key, x.tone)}` })),
      next_steps: [nextStepFor(r.readings.some((x) => x.tone === 'flagged') ? 'flagged' : r.readings.some((x) => x.tone === 'borderline') ? 'borderline' : 'normal')],
      uncertainty: 'Readings depend on lighting, timing and strip brand. The colour chart is illustrative and not validated.',
      model: 'built in Lumenova guide (not AI)',
      source: 'gemini',
      checks: {},
    };
  }
  return {
    summary: `LH category: ${r.category}${r.ratio !== undefined ? ` (T/C ratio ${r.ratio.toFixed(2)})` : ''}.`,
    items: [{ parameter: 'LH category', explanation: 'A test line as dark as or darker than the control line usually means an LH surge, which often comes 24 to 36 hours before ovulation. A fainter line means LH is below the surge level.' }],
    next_steps: ['Test at the same time each day and track the trend rather than one result.', 'Talk to a doctor if your cycles are irregular or you have concerns.'],
    uncertainty: 'Line darkness from a photo is approximate. This does not confirm ovulation.',
    model: 'built in Lumenova guide (not AI)',
    source: 'gemini',
    checks: {},
  };
}
