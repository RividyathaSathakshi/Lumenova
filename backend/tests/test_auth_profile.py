from app.services import mailer

from .conftest import register


def test_health(client):
    r = client.get("/api/health").json()
    assert r["status"] == "ok" and r["database"] == "ok"
    assert r["model"]["id"] == "sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1" and r["model"]["configured"] is False
    assert r["model"]["fallback"] == "urine-test-strips-main/24"
    assert r["gemini"]["configured"] is False


def test_swagger_ui(client):
    assert client.get("/api/docs").status_code == 200
    assert "/api/analysis/urine" in client.get("/api/openapi.json").json()["paths"]


def test_register_requires_consent_and_strong_password(client):
    assert register(client, consent=False).json()["error"]["code"] == "consent_required"
    bad = client.post("/api/auth/register", json={"email": "x@example.com", "password": "short", "consent_health_data": True})
    assert bad.status_code == 422 and bad.json()["error"]["details"][0]["field"] == "password"
    assert "short" not in bad.text  # submitted values are never echoed


def test_register_login_logout_flow(client):
    r = register(client)
    assert r.status_code == 201
    assert "password" not in r.text and "hash" not in r.text
    cookie = r.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie
    assert client.get("/api/auth/me").json()["email"] == "ana@example.com"
    assert client.get("/api/auth/session").json()["user"]["email"] == "ana@example.com"
    assert register(client).json()["error"]["code"] == "email_taken"
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/session").json() == {"user": None}
    wrong = client.post("/api/auth/login", json={"email": "ana@example.com", "password": "wrong password!"})
    assert wrong.status_code == 401 and wrong.json()["error"]["code"] == "invalid_credentials"
    assert client.post("/api/auth/login", json={"email": "ANA@example.com", "password": "correct horse battery"}).status_code == 200


def test_csrf_header_required(client):
    client.headers.pop("X-Requested-With")
    assert register(client).json()["error"]["code"] == "csrf"


def test_login_rate_limited(client):
    codes = [client.post("/api/auth/login", json={"email": "z@example.com", "password": "nope nope nope"}).status_code for _ in range(12)]
    assert 429 in codes


def test_forgot_without_email_service_is_honest(client):
    r = client.post("/api/auth/forgot", json={"email": "ana@example.com"})
    assert r.status_code == 503 and r.json()["error"]["code"] == "email_not_configured"


def test_password_reset_flow(make_client):
    c = make_client(SMTP_HOST="memory", SMTP_FROM="noreply@example.com")
    mailer._sent.clear()
    register(c)
    assert c.post("/api/auth/forgot", json={"email": "nobody@example.com"}).status_code == 202
    assert not mailer._sent  # no email for unknown accounts, same response
    assert c.post("/api/auth/forgot", json={"email": "ana@example.com"}).status_code == 202
    link = mailer._sent[-1].get_content()
    token = link.split("token=")[1].split()[0]
    assert c.post("/api/auth/reset", json={"token": token, "password": "a brand new password"}).status_code == 204
    assert c.get("/api/auth/me").status_code == 401  # signed out everywhere
    assert c.post("/api/auth/reset", json={"token": token, "password": "another new password"}).status_code == 400
    assert c.post("/api/auth/login", json={"email": "ana@example.com", "password": "a brand new password"}).status_code == 200


def test_profile_update_export_delete(client):
    register(client)
    p = client.patch("/api/profile", json={"display_name": "Ana", "preferences": {"language": "kn"}}).json()
    assert p["display_name"] == "Ana" and p["preferences"]["language"] == "kn"
    export = client.get("/api/profile/export").json()
    assert export["profile"]["email"] == "ana@example.com" and export["records"] == []
    assert client.delete("/api/profile").status_code == 204
    assert client.post("/api/auth/login", json={"email": "ana@example.com", "password": "correct horse battery"}).status_code == 401
