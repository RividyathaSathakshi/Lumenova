# Lumenova deployment report (2026-12-02)

## Build and test results (branch `ccr-a7cecc9c-ncf23i`, commit `d36d4a5`)

| Check | Result |
| --- | --- |
| TypeScript (app + functions) | Pass |
| Frontend production build | Pass |
| Backend pytest | 32 passed |
| Playwright against the Docker stack | 137 passed, 0 failed |
| axe-core accessibility | 0 violations |
| `docker compose config` / `build` / `up -d` | Pass; db, backend, frontend healthy |
| Persistence after `down` / `up` | Pass (users and records kept) |
| Live Roboflow request from the app | **Not run**: `ROBOFLOW_API_KEY` not configured |
| Live Gemini request | **Not run**: `GEMINI_API_KEY` not configured |

## Where things are deployed

| Target | Status |
| --- | --- |
| GitHub Pages (https://rividyathasathakshi.github.io/Lumenova/) | Live, but serves the **frontend only** from `main` (older version until this PR is merged). No backend, so it runs in browser only mode. |
| Netlify | **Not deployed**: no Netlify site or credentials in this environment. `netlify.toml` and `netlify/functions/detect.ts` are ready. |
| Docker Compose (full stack) | Verified locally in the build environment only. No production server was provided. |

## Manual actions required

1. **Full stack (recommended):** on a server or PC with Docker, copy `.env.example` to `.env`, set `POSTGRES_PASSWORD`,
   `ROBOFLOW_API_KEY` and `GEMINI_API_KEY`, run `docker compose up -d --build`. Put HTTPS in front and set
   `PUBLIC_URL`, `CORS_ORIGINS` and `COOKIE_SECURE=true`.
2. **Netlify (detection only):** import the repo in Netlify, add `ROBOFLOW_API_KEY` under Site settings → Environment
   variables, deploy. Accounts, records sync and Gemini need the FastAPI backend.
3. **Verify live inference:** after adding the key, scan a strip; the result's method panel shows the model used.
4. Optional: `SMTP_*` for password reset email.
5. Merge the pull request to update GitHub Pages.

Secrets: `.env` is git and docker ignored; no keys are in the repository or images.
