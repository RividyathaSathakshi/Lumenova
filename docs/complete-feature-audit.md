# Lumenova feature audit (2026-12-02)

Legend: **Working** = verified end to end here. **Mocked** = verified with a recorded or mocked external service.
**Unverified** = needs credentials not available. **Missing** = not built.

| Feature | Status | Evidence |
| --- | --- | --- |
| Homepage, navigation, strip explorer | Working | Playwright (desktop, tablet, mobile) |
| Register, login, logout, password visibility, protected Account | Working | Playwright against Docker + Postgres; pytest |
| Profile edit, consent toggles, JSON export, account deletion | Working | Playwright + pytest |
| Forgot / reset password | Working with SMTP; **unverified live** | pytest with in memory mailer; no SMTP configured |
| Dashboard | Working | Playwright |
| Camera capture, preview, retake, upload | Working | Playwright (Chromium fake camera) |
| Image quality checks (dark, glare, blur) | Working | pytest + Playwright; real request in Docker |
| Roboflow detection (`sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1`, backup `urine-test-strips-main/24`) | **Mocked / unverified live** | Model verified via Roboflow connector; app tested with a recorded real response. App has no `ROBOFLOW_API_KEY`, live call returns `roboflow_not_configured` |
| Low confidence / missing pads → retake or manual | Working | pytest + Playwright |
| Colour analysis (trimmed mean RGB → CIELAB → CIEDE2000, Culori) | Working, **chart illustrative and unvalidated** | Playwright; values stored with ΔE and `chart_validated: false` |
| Manual entry and manual correction | Working | Playwright |
| OPK line measurement, T/C ratio, categories | Working (thresholds unvalidated) | Playwright + pytest |
| Results, history graph, insights | Working | Playwright |
| Save, view, delete records (guest local, account in Postgres) | Working | Playwright; data kept across `docker compose down`/`up` |
| Health calendar (add, edit, delete, estimates) | Working | Playwright |
| Calendar **reminders** | **Missing** | No notifications are implemented |
| Lifestyle logging, weekly graphs, evidence based suggestions | Working | Playwright |
| Nearby healthcare map (OpenStreetMap) | Mocked | Playwright with mocked OSM (sandbox cannot reach OSM) |
| Gemini explanations and chatbot | **Unverified live** | Real backend returns `gemini_not_configured`; safety prompt and filters tested with mocks |
| CV vs Gemini comparison | Working (detection part); Gemini part mocked | Playwright against real backend |
| Accessibility | Working | axe-core: 0 violations on 19 pages |
