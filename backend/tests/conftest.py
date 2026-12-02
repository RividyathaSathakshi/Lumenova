import io
import json
import os
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

FIX = Path(__file__).parent / "fixtures"


@pytest.fixture()
def make_client(tmp_path, monkeypatch):
    def _make(**env):
        monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/test.db")
        for k in ("ROBOFLOW_API_KEY", "GEMINI_API_KEY", "SMTP_HOST", "SMTP_FROM"):
            monkeypatch.delenv(k, raising=False)
        for k, v in env.items():
            monkeypatch.setenv(k, v)
        from app import config
        from app.security import limiter

        config.reset_settings()
        limiter.hits.clear()
        from app.main import create_app

        c = TestClient(create_app())
        c.headers.update({"X-Requested-With": "lumenova"})
        return c

    yield _make
    from app.services import gemini, roboflow

    roboflow.set_transport(None)
    gemini.set_transport(None)


@pytest.fixture()
def client(make_client):
    return make_client()


def register(c, email="ana@example.com", password="correct horse battery", consent=True):
    return c.post("/api/auth/register", json={"email": email, "password": password, "consent_health_data": consent})


@pytest.fixture()
def recorded_roboflow():
    return json.loads((FIX / "roboflow_lumenova_strips_1.json").read_text())


@pytest.fixture()
def sample_jpeg():
    return (FIX / "sample-strip.jpg").read_bytes()


def mock_transport(handler):
    return httpx.MockTransport(handler)
