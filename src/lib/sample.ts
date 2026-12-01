/**
 * A real strip photo from the Lumenova dataset with the detections our
 * lumenova-strips/1 YOLO26 model returned for it. Lets the scan flow be tried
 * on hosts with no detect function (e.g. GitHub Pages). Colour matching still
 * runs live in the browser.
 */
export const SAMPLE_IMAGE = `${import.meta.env.BASE_URL}sample-strip.jpg`;

export const SAMPLE_DETECTION = {
  model: 'lumenova-strips/1',
  result: {
    image: { width: 3024, height: 4032 },
    predictions: [
      { x: 1190.5, y: 2241, width: 1793, height: 778, confidence: 0.8965, class: 'strip' },
      { x: 747, y: 2411, width: 90, height: 78, confidence: 0.8416, class: 'glucose' },
      { x: 1049, y: 2295, width: 96, height: 84, confidence: 0.8037, class: 'ketone' },
    ],
  },
};
