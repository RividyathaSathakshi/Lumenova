# Lumenova

A women's health screening and wellness prototype that reads urine test strips (glucose and ketone pads by
camera) and LH ovulation strips (T and C lines) from a phone photo, and helps people track results,
cycles and lifestyle.

> **Not a diagnostic tool.** Lumenova is not clinically validated, does not diagnose conditions and never
> prescribes treatment. Detection confidence is not medical accuracy. Please consult a healthcare professional.

## Architecture

```
Browser (React + Vite + TypeScript + Tailwind)
   │  camera / upload, quality checks, Culori colour matching (CIELAB, CIEDE2000), OPK line measurement
   ▼
frontend container: nginx ── serves the app, proxies /api ──▶ backend container: FastAPI
                                                               │  auth, records, journal, analysis, chat,
                                                               │  comparison, Swagger UI at /api/docs
                                                               ├──▶ Roboflow hosted inference (our YOLO26s, backup urine-test-strips-main/24)
                                                               ├──▶ Google Gemini (explanations, chatbot)
                                                               └──▶ db container: PostgreSQL (persistent volume)
```

There is no separate ML container: inference runs on Roboflow's hosted API and no local weights are
bundled, so the backend calls Roboflow directly. The model improvement scripts (`backend/ml`) run inside the
backend image. No GPU is needed.

### Urine pipeline

1. Photo from the live camera (with a positioning frame) or an upload.
2. On device checks for darkness, glare (clipped highlights) and blur (variance of the Laplacian).
3. `POST /api/analysis/urine`: the backend validates and resizes the image, measures quality again, and sends
   it to our Roboflow YOLO26s model (`sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1`), falling back to
   `urine-test-strips-main/24` only if ours fails. Pads below 50% detection confidence are not read; the app asks
   for a retake or manual entry. It returns the model's real boxes, labels and confidences, the model version, and
   which parameters are supported (glucose, ketone) and unsupported (the other eight, entered manually).
4. In the browser, each detected pad's centre is sampled, glare and the darkest 10% are dropped, the median
   colour is converted to CIELAB with **Culori**, and the nearest level in the reference chart is chosen by
   CIEDE2000, with the runner up distance shown. Charts are configured in `src/lib/charts.ts`; the only chart
   included is **illustrative and unvalidated**, and every result says so.
5. Results show measured values, manual entries separately, method, image quality, limitations, a graph of your
   history directly below, an optional manual correction, and an optional **separate** Gemini explanation that
   is checked so it cannot add values that were not measured.

## Run with Docker (Windows PowerShell)

Requirements: Docker Desktop with Compose v2.

```powershell
git clone https://github.com/RividyathaSathakshi/Lumenova.git
cd Lumenova
Copy-Item .env.example .env
notepad .env        # set POSTGRES_PASSWORD, and ROBOFLOW_API_KEY / GEMINI_API_KEY if you have them

docker compose config --quiet
docker compose build
docker compose up -d
docker compose ps   # all three services should be "healthy"

Invoke-RestMethod http://localhost:8080/api/health
Start-Process http://localhost:8080          # the app
Start-Process http://localhost:8080/api/docs # Swagger UI
```

Without API keys the app still runs: strip detection and AI features answer "not configured" instead of
showing made up results, and everything else works.

| Task | Command |
| --- | --- |
| Logs | `docker compose logs -f backend` |
| Stop (keep data) | `docker compose down` |
| Delete all data | `docker compose down -v` |
| Rebuild after changes | `docker compose up -d --build` |
| Docker Hub rate limit | add `NGINX_IMAGE=mirror.gcr.io/library/nginx:1.27-alpine` to `.env` |
| Behind a TLS inspecting proxy | build with a secret: `docker compose build` reads an optional `extra_ca` secret, see `backend/Dockerfile` |

### Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | yes | Database password |
| `ROBOFLOW_API_KEY` | for detection | Roboflow private key (server only) |
| `ROBOFLOW_MODEL` | no | Model id, default `sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1` |
| `ROBOFLOW_FALLBACK_MODEL` | no | Backup if ours fails, default `urine-test-strips-main/24`; empty disables |
| `MIN_PAD_CONFIDENCE` | no | Pads below this detection confidence are not read (default 0.5) |
| `GEMINI_API_KEY` | for AI | Google AI Studio key (server only) |
| `GEMINI_MODEL` | no | Default `gemini-2.5-flash`; confirm against Google's current model list |
| `SMTP_HOST`, `SMTP_FROM`, ... | for password reset | Without SMTP, reset requests say email is not configured |
| `PUBLIC_URL`, `CORS_ORIGINS`, `COOKIE_SECURE` | production | Use https and `COOKIE_SECURE=true` |

Secrets live only in `.env` (ignored by git and `.dockerignore`) and are passed to containers at runtime.

## Develop without Docker (PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python -m pytest                       # 29 tests
$env:DATABASE_URL = "sqlite:///./lumenova.db"
uvicorn app.main:app --reload          # http://localhost:8000/api/docs

# second terminal, repository root
npm install
npm run dev                            # http://localhost:5173, /api proxied to :8000
```

## API

Swagger UI: `/api/docs`. Main groups: `/api/health`, `/api/images/quality`, `/api/analysis/{urine,opk,explain}`,
`/api/auth/{register,login,logout,session,me,forgot,reset}`, `/api/profile` (+ `/export`, delete),
`/api/records`, `/api/journal`, `/api/calendar`, `/api/lifestyle/weekly`, `/api/chat`, `/api/comparisons`.

Security: scrypt password hashes, opaque session tokens in an HttpOnly SameSite cookie, a required
`X-Requested-With` header on state changing requests, rate limits on auth and AI endpoints, per user data
isolation, one JSON error shape, and access logs without bodies, query strings or emails.

## Data and privacy

- **Guests**: records and journal stay in this browser (localStorage); strip photos in IndexedDB.
- **Signed in with consent**: records and journal are stored in the account (Postgres) and can be exported or
  deleted. Photos are uploaded only if "store strip photos" is turned on; turning it off deletes them.
- Local data does not sync automatically; signed in users can upload what was saved before signing in.
- Gemini only receives the measured values shown on a result, or records you explicitly choose to share.
- Nearby healthcare uses OpenStreetMap (Nominatim, Overpass); listings and hours are as listed there.
- Users' personal photos are never sent to Roboflow datasets or used for training.

## Model improvement

See [`backend/ml/README.md`](backend/ml/README.md): dataset QC, duplicate and leakage checks, held out test
evaluation (precision, recall, F1, mAP50, mAP50-95), comparison against the active model on the same test set,
approval by a named person, activation and rollback. Nothing deploys automatically.

## Static hosting

`.github/workflows/pages.yml` publishes the frontend alone to GitHub Pages. Without a backend the app runs in
local only mode and says which features are unavailable. Set the repository variable `API_BASE` to a deployed
backend URL to connect it (the backend's `CORS_ORIGINS` and `COOKIE_SECURE` must allow that origin).
