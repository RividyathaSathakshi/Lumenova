# Lumenova

A clearer way to understand your health. Lumenova is a mobile first web app that gives simple, AI assisted
insights from urine and ovulation (LH) test strips using a phone camera. Records stay in the browser.

> Not a diagnosis. Lumenova offers general information only and never prescribes medicines or treatments.
> Please consult a healthcare professional.

## Features

| Area | What it does |
| --- | --- |
| Home | Interactive strip explorer (drag, rotate, zoom, tap pads and lines, illustrative scales; learning only), how it works, technology and privacy |
| Dashboard | Start a urine or ovulation test, recent activity, trend preview, Ask Lumenova (real records only) |
| Urine test | Guided preparation, live camera with positioning guide or upload, light, glare and blur checks, YOLO26s detection, CIELAB colour matching |
| Ovulation test | Guided preparation, camera or upload, tap and drag C and T markers, T/C ratio, Low, Rising or Peak |
| Manual entry | Record any of 10 urine pads or an ovulation result by hand; add hand readings to a camera scan |
| Result page | What was detected, a graph of your saved history directly below, what it generally means, what to consider next, limitations and notes |
| Insights & Trends | Chart.js trends for urine pads and the T/C ratio, 7 days, 30 days, 3 months or custom range, date wise history |
| Health Calendar | Month view of periods, tests, symptoms, lifestyle logs and notes with add, edit and delete; cycle, period and fertile window estimates labelled as estimates |
| Lifestyle | Log sleep, water, mood and stress, activity and symptoms; personal suggestions only from recorded data, each stating its basis; labelled general tips otherwise |
| My Records | Search and filter, notes, detail view, delete, CSV and PDF export, clear all with confirmation |
| Nearby Healthcare | Clinics, laboratories and pharmacies from OpenStreetMap on a Leaflet map, by location (on request) or area or PIN code |
| Ask Lumenova | Gemini assisted chat in English, Kannada and Hindi with safety instructions |
| Settings & Privacy | Data handling, connected services, model details, safety and terms |

## Pipeline

```
photo → quality check (on device) → YOLO26s on Roboflow finds the pads → CIEDE2000 colour match in CIELAB → result
```

1. **Photo.** Taken with the live camera (rear camera, positioning frame) or uploaded. The browser resizes it and
   checks brightness, clipped highlights (glare) and sharpness (variance of the Laplacian) before anything is sent.
2. **Detection.** The JPEG is posted to `/.netlify/functions/detect`, which forwards it to Roboflow hosted inference
   with `ROBOFLOW_API_KEY` held on the server. Model `ROBOFLOW_MODEL` (default `lumenova-strips/1`, a YOLO26s model
   with classes `glucose`, `ketone`, `strip`; Roboflow reports mAP50 98.1% on validation), falling back to
   `urine-test-strips-main/24`, and from `serverless.roboflow.com` to `detect.roboflow.com`.
3. **Colour.** For each glucose and ketone pad, the most confident box is used, its centre 50% is averaged, and the
   nearest reference colour is chosen with CIEDE2000 using [culori](https://culorijs.org).
4. **Result.** Readings are saved to `localStorage` (`lumenova.records.v2`; older `lumenova.history.v1` scans are
   migrated automatically).

Ovulation analysis runs entirely on the device: darkness is the mean of `1 − luminance` around each marker and
`R = T / C` gives Low (below 0.8), Rising (0.8 to 1.0) or Peak (1.0 or above). These cut offs are not clinically
validated.

Detection confidence only says how sure the model is that it found a pad. It is not medical accuracy.

## Stack

React 18, TypeScript, Vite, Tailwind CSS, Motion (`motion/react`), Lucide icons, Chart.js with react-chartjs-2,
Leaflet with react-leaflet, jsPDF, culori, Netlify Functions. Typeface: Plus Jakarta Sans.

Motion respects `prefers-reduced-motion`: `MotionConfig` skips all animations when the user asks for reduced motion.

## Develop

```bash
npm install
cp .env.example .env     # add ROBOFLOW_API_KEY and GEMINI_API_KEY
npx netlify dev          # app and functions on http://localhost:8888
```

`npm run dev` runs the frontend alone. Without the functions, strip analysis and Ask Lumenova show a clear
"not connected" message, never made up results. A clearly labelled sample strip (not saved) can still be tried.

## Deploy

**Netlify (full app).** `netlify.toml` sets the build (`npm run build`), publish folder (`dist`), functions folder
(`netlify/functions`) and SPA redirect. Set `ROBOFLOW_API_KEY` and `GEMINI_API_KEY` in the site's environment
variables. Optional: `ROBOFLOW_MODEL`, `GEMINI_MODEL` (default `gemini-2.5-flash`), `ALLOWED_ORIGIN`.

**GitHub Pages (static).** `.github/workflows/pages.yml` publishes on push to `main` once Pages is set to
"GitHub Actions". Pages cannot run functions; set the repository variable `API_BASE` to a Netlify site URL to
enable strip analysis and Ask Lumenova there.

## Privacy

Records live only in the browser that created them and do not sync between devices. Urine strip photos are sent to
Roboflow when analysed, chat messages (and readings only if the user opts in) go to Google Gemini, and nearby
searches go to OpenStreetMap Nominatim and Overpass.
