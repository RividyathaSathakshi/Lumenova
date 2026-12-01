# Lumenova

Read your urine test strip with just your phone camera. Lumenova is a mobile first web app that
checks glucose and ketone pads in seconds. It is free, needs no signup, and keeps your history on
your phone.

> Not a diagnosis. Please consult a healthcare professional.

## Pipeline

```
photo  →  our YOLO26 model (Roboflow)  →  CIEDE2000 colour matching  →  result
          finds the pads                  reads each pad                 level, status, meaning
```

1. **Photo.** The user takes or uploads a photo on `/scan`
   (`<input accept="image/*" capture="environment">`). The browser resizes it to at most 1280px
   and runs a quick quality check (mean brightness and variance of the Laplacian). Dark or blurry
   photos are rejected with an inline message before anything is uploaded.
2. **Detection.** The base64 JPEG is posted to `/.netlify/functions/detect`. The function forwards
   it to Roboflow hosted inference as `application/x-www-form-urlencoded`, using
   `ROBOFLOW_API_KEY` on the server only. The key never reaches the browser.
   * Model: `ROBOFLOW_MODEL`, default `lumenova-strips/1`, our own trained YOLO26 model with the
     classes `glucose`, `ketone` and `strip`. It finds the pads with 99.3% mAP50 on test photos.
   * If that fails, it falls back to `urine-test-strips-main/24`.
   * Each model is tried on `https://serverless.roboflow.com/{model}` and then
     `https://detect.roboflow.com/{model}`.
   * The response is `{ model, result }`, where `result` is the raw Roboflow JSON.
3. **Colour matching.** For every class containing `glucose` or `ketone` (case insensitive), the
   app keeps the most confident box, crops its centre 50%, averages the RGB, and picks the nearest
   chart colour by CIEDE2000 distance using [culori](https://culorijs.org).

   | Level    | Glucose   | Ketone    | Status     |
   |----------|-----------|-----------|------------|
   | Negative | `#7FCBC4` | `#F2D8C9` | Normal     |
   | Trace    | `#8FC9A0` | `#E9B9B0` | Borderline |
   | 1+       | `#8DB36B` | `#D98C93` | Flagged    |
   | 2+       | `#8A8F3F` | `#B85A73` | Flagged    |
   | 3+       | `#6B5A2A` | `#7E2E52` | Flagged    |

4. **Result.** Boxes and labels are drawn on a canvas, and each pad gets a card with its level,
   status, a one line meaning and the detection confidence. Each scan is saved to `localStorage`
   and listed on `/history`.

### Ovulation (`/ovulation`)

The user photographs an LH strip and taps the C line, then the T line. Darkness is the average of
`1 − luminance` in a small square around each tap, and `R = T / C`:

* **Low**: R below 0.8
* **Rising**: R from 0.8 to 1.0
* **Peak**: R of 1.0 or above, the best days to try

This runs entirely in the browser; LH photos are never uploaded.

## Stack

React, Vite, TypeScript, Tailwind CSS, Phosphor icons, Manrope, Netlify Functions.

Design rules: Manrope only (400 to 700, no italics), flat backgrounds, a spacing scale locked to
0/2/4/8/12/16/24/32/40/48/64/80/96px, text style classes (`heading-1..6`, `title-1..5`,
`body-1..6`, `button-md/sm`, `caption-1..5`), motion on transform and opacity only with
`cubic-bezier(0.22, 1, 0.36, 1)` at 500ms, and full support for `prefers-reduced-motion`.

## Develop

```bash
npm install
cp .env.example .env    # add your Roboflow API key
npx netlify dev         # app and functions on http://localhost:8888
```

`npm run dev` runs the frontend alone; the scan page needs `netlify dev` to reach the function.

## Deploy

Connect the repo to Netlify. `netlify.toml` sets the build command (`npm run build`), the publish
folder (`dist`), the functions folder (`netlify/functions`) and the SPA redirect. Set
`ROBOFLOW_API_KEY` (and optionally `ROBOFLOW_MODEL`) in the site's environment variables.

## Deploy to GitHub Pages

`.github/workflows/pages.yml` builds the site and publishes it to
`https://<user>.github.io/<repo>/` on every push to `main` (or by hand from the Actions tab).

1. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Merge into `main`, or run the workflow by hand from **Actions → Deploy to GitHub Pages → Run workflow**.

GitHub Pages only serves static files, so it cannot run the `detect` function. Landing, history
and ovulation work there as is. For scanning, host the function on Netlify (see above), then add a
repository variable under **Settings → Secrets and variables → Actions → Variables**:
`DETECT_URL` = `https://<your-site>.netlify.app/.netlify/functions/detect`, and rerun the workflow.
Optionally set `ALLOWED_ORIGIN=https://<user>.github.io` on Netlify to accept calls only from
your Pages site.
