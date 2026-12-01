"""Lumenova API. Swagger UI is served at /api/docs."""
import logging
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import init_engine
from .errors import install_error_handlers
from .routers import analysis, auth, chat, comparison, health, journal, profile, records

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("lumenova.http")


def create_app() -> FastAPI:
    s = get_settings()
    init_engine(s.database_url)
    app = FastAPI(
        title="Lumenova API",
        version="1.0.0",
        description="Screening and wellness prototype. Not a diagnostic service.",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=s.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type", "X-Requested-With"],
    )

    @app.middleware("http")
    async def access_log(request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        # Method, path and status only: no query strings, bodies, cookies or emails.
        log.info("%s %s %s %.0fms", request.method, request.url.path, response.status_code, (time.perf_counter() - start) * 1000)
        return response

    install_error_handlers(app)
    for r in (health, analysis, auth, profile, records, journal, chat, comparison):
        app.include_router(r.router, prefix="/api")
    return app


app = create_app()
