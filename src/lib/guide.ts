/**
 * Built in Lumenova guide used when the Gemini service is not connected. These are fixed,
 * reviewed answers, not AI. They give general information only, never a diagnosis.
 */
type Entry = { keys: string[]; answer: string };

const ENTRIES: Entry[] = [
  {
    keys: ['trace', 'ಟ್ರೇಸ್', 'ट्रेस'],
    answer:
      '**Trace** means the strip saw a very small amount. For ketones this is common after fasting, a low carbohydrate meal or hard exercise. For glucose it can follow a sugary meal.\n- Repeat the test on another day at the time your kit says\n- Drink water normally\n- If Trace or higher keeps appearing, or you feel unwell, talk to a doctor',
  },
  {
    keys: ['ketone', 'ಕೀಟೋನ್', 'कीटोन'],
    answer:
      'Ketones are made when the body burns fat for energy, for example during fasting, low carbohydrate eating, illness or when blood sugar is high.\n- Negative is the usual result\n- Trace or 1+ is often linked to fasting or exercise\n- 2+ or higher, especially with nausea, thirst or tiredness, needs medical advice promptly',
  },
  {
    keys: ['glucose', 'sugar', 'ಗ್ಲೂಕೋಸ್', 'ग्लूकोज', 'शुगर'],
    answer:
      'The glucose pad shows sugar in urine. Negative is the usual result. Sugar in urine can be linked to raised blood sugar, but a strip cannot tell why it is there.\n- If glucose shows up more than once, share the readings with a doctor\n- Do not change any medicine based on a strip reading',
  },
  {
    keys: ['peak', 'ಪೀಕ್', 'पीक', 'surge', 'lh'],
    answer:
      'A **Peak** ovulation result means the test (T) line is as dark as or darker than the control (C) line. This is usually read as an LH surge, and ovulation often follows within about one to two days.\n- These are generally considered the most fertile days\n- An LH test does not confirm ovulation and is not contraception',
  },
  {
    keys: ['rising', 'low', 'ovulation', 'opk', 'ಅಂಡೋತ್ಪತ್ತಿ', 'ओव्यूलेशन'],
    answer:
      'Lumenova compares how dark the test (T) line is with the control (C) line:\n- **Low**: T/C below 0.8\n- **Rising**: 0.8 to 1.0, test again in 12 to 24 hours\n- **Peak**: 1.0 or above\nThese cut offs are a guide and are not clinically validated. Always follow your kit leaflet.',
  },
  {
    keys: ['photo', 'picture', 'camera', 'ಫೋಟೋ', 'फोटो'],
    answer:
      'For a good strip photo:\n- Read the strip at the time printed on your kit\n- Lay it flat on plain white paper\n- Use daylight or a bright room, no flash glare or shadows\n- Hold the phone straight above so every pad is in the frame',
  },
  {
    keys: ['vary', 'accurate', 'accuracy', 'why', 'ಏಕೆ', 'क्यों', 'बदल'],
    answer:
      'Strip readings can change with lighting, the camera, the reading time, how much you drank, what you ate and the strip brand. Lumenova finds the pads with a trained YOLO26s model (98.1% mAP50 on test photos) and matches colours with CIEDE2000, but this measures how well pads are found, not medical accuracy.',
  },
  {
    keys: ['how', 'work', 'model', 'ai', 'yolo'],
    answer:
      'Lumenova works in three steps:\n- Our YOLO26s model finds the strip and the glucose and ketone pads\n- The centre of each pad is cropped and its colour averaged\n- The colour is converted to CIELAB and matched to the chart with CIEDE2000\nSee **Our AI model** in the menu for the training data and results.',
  },
];

const FALLBACK =
  'I can answer common questions about urine strips (glucose, ketones, Trace), ovulation tests (T and C lines, Rising, Peak), taking a good photo, and how Lumenova works. Try one of the suggested questions. For anything about your own health, please talk to a doctor or pharmacist.';

export function guideAnswer(question: string) {
  const q = question.toLowerCase();
  const hit = ENTRIES.find((e) => e.keys.some((k) => q.includes(k.toLowerCase())));
  return hit ? hit.answer : FALLBACK;
}
