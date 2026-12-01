# Lumenova backend, AI, computer vision and Docker: implementation report

Date: 2026-12-01. Branch `ccr-a7cecc9c-ncf23i`, commits `9729eeb` to `d82a88d`.

## Missing inputs (not fabricated)

| Input | Status | Effect |
| --- | --- | --- |
| `ROBOFLOW_API_KEY` | Not provided | Live inference not run. `/api/analysis/urine` answers `roboflow_not_configured`. Tests use a **recorded real response** from `lumenova-strips/1` (taken through the Roboflow connector, labelled in the fixture). |
| `GEMINI_API_KEY` | Not provided | Explanations and chat answer `gemini_not_configured`. Request shape tested against mocks only. |
| Gemini model id | Not verified | `ai.google.dev` is unreachable from this environment, so `gemini-2.5-flash` is configurable (`GEMINI_MODEL`) and reported as unverified. |
| Manufacturer colour charts | None supplied | Only an illustrative, unvalidated chart is included, and results say so. |
| Roboflow dataset download | Blocked by network policy | `ml.qc` and `ml.evaluate` were tested on synthetic COCO data, not the real export. |
| SMTP | Not configured | Password reset reports "email not configured"; the full flow is tested with an in-memory mailer. |

## Features

| Feature | Files | Status | Tests performed | Result |
| --- | --- | --- | --- | --- |
| Health, Swagger, errors, CORS, logging | `backend/app/main.py`, `errors.py`, `config.py`, `routers/health.py` | Done | pytest; curl through nginx | Pass. 22 API paths; logs hold no emails, bodies or keys |
| Image upload and quality | `services/imaging.py`, `routers/analysis.py` | Done | pytest (bad file, dark image); real request in Docker | Pass (brightness 123.6, sharpness 549.5 on the sample) |
| Urine analysis via Roboflow YOLO26s | `services/roboflow.py`, `routers/analysis.py` | Done, **not run live** | pytest with recorded real output, 429, timeout, no pads | Pass. Live call needs a key |
| OPK analysis API | `routers/analysis.py` | Done | pytest with a synthetic strip | Pass |
| Culori colour pipeline, configurable charts | `src/lib/analyse.ts`, `colour.ts`, `charts.ts` | Done | Playwright: values stored with ΔE and chart flags | Pass. Chart is illustrative |
| Gemini explanation, separate from measurements | `services/gemini.py`, `components/AiExplanation.tsx` | Done, **not run live** | pytest (drops unmeasured items, error mapping); Playwright (real 503, mocked answer) | Pass |
| Chatbot with opt-in record sharing | `routers/chat.py`, `pages/Ask.tsx` | Done, **not run live** | pytest (only own selected records sent); Playwright | Pass |
| CV vs Gemini comparison | `routers/comparison.py`, `services/metrics.py`, `pages/Compare.tsx` | Done | pytest; Playwright drawing reference boxes, real backend report | Pass |
| Model improvement tooling | `backend/ml/*` | Done | pytest: duplicates, leakage, metrics, gate, rollback | Pass (synthetic data) |
| Auth: register, login, logout, forgot, reset, password visibility, protected route | `routers/auth.py`, `security.py`, `src/pages/auth/*` | Done | pytest; Playwright against Docker | Pass |
| Consent, profile, export, delete account | `routers/profile.py`, `pages/auth/Account.tsx` | Done | pytest; Playwright | Pass |
| Records, journal, calendar, weekly lifestyle APIs | `routers/records.py`, `routers/journal.py` | Done | pytest (isolation, validation, gaps); Playwright sync | Pass |
| Account sync, IndexedDB images | `src/lib/records.ts`, `journal.ts`, `imageStore.ts`, `session.ts` | Done | Playwright: sign out shows local, sign in restores | Pass |
| Results, graphs, correction | `pages/Result.tsx`, `components/HistoryChart.tsx` | Done | Playwright | Pass |
| Lifestyle energy, weekly graphs | `components/EntryForm.tsx`, `WeeklyCharts.tsx` | Done | Playwright | Pass |
| Nearby healthcare with hospitals | `lib/places.ts`, `pages/Nearby.tsx` | Done | Playwright with mocked OpenStreetMap | Pass. Live OSM not reachable here |
| Docker Compose | `docker-compose.yml`, `backend/Dockerfile`, `Dockerfile.frontend`, `deploy/nginx.conf` | Done | `config`, `build`, `up -d`, `ps`; persistence across `down`/`up` | Pass. 3 services healthy |

## Test totals (last run)

- Backend pytest: **29 passed**.
- Playwright against the Docker stack: **135 checks passed, 0 failed**, at 390, 768 and 1280 px.
- axe-core accessibility: **0 violations** on 19 pages.

## Removed

- `netlify/functions/detect.ts`, `ask.ts` and `netlify.toml`. The FastAPI backend replaces them with the same
  Roboflow and Gemini calls, plus auth and validation. Keeping both would have duplicated the API logic.

## Remaining limitations

- Live Roboflow and Gemini calls are unverified until keys are added.
- The reference colour chart is illustrative, and the OPK T/C cut offs are not clinically validated.
- The rate limiter is in memory, which suits a single backend instance only.
- Sessions use cookies on the app's own origin. The GitHub Pages copy has no backend and runs in local-only mode.
- The sandbox needed a local, uncommitted compose override (host network and a CA certificate) to build images.
  Normal machines do not need it.
