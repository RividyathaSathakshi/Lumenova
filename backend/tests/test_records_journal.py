from datetime import date, timedelta

from .conftest import register

URINE = {
    "id": "rec-1",
    "type": "urine",
    "method": "camera",
    "createdAt": "2026-11-20T09:30:00Z",
    "model": "lumenova-strips/1",
    "readings": [
        {"key": "glucose", "level": "Negative", "tone": "normal", "source": "camera", "confidence": 0.84,
         "colour": {"sample_hex": "#80c9c0", "lab": [76.1, -24.0, -3.1], "matched_level": "Negative", "delta_e": 2.1,
                    "runner_up_delta_e": 6.3, "chart_id": "illustrative-v1", "chart_validated": False, "pixels_used": 210}},
        {"key": "protein", "level": "Trace", "tone": "borderline", "source": "manual"},
    ],
    "image": "data:image/jpeg;base64,/9j/4AAQ",
}
OPK = {"id": "rec-2", "type": "ovulation", "method": "camera", "createdAt": "2026-11-21T09:30:00Z", "c": 0.6, "t": 0.66, "ratio": 1.1, "category": "Peak"}


def test_records_need_sign_in_and_consent(client):
    assert client.get("/api/records").status_code == 401
    register(client)
    client.patch("/api/profile", json={"consent_health_data": False})
    assert client.put("/api/records/rec-1", json=URINE).json()["error"]["code"] == "consent_required"


def test_record_crud_and_validation(client):
    register(client)
    r = client.put("/api/records/rec-1", json=URINE)
    assert r.status_code == 200 and r.json()["readings"][0]["colour"]["chart_validated"] is False
    assert "image" not in r.json()  # no image consent yet
    assert client.put("/api/records/rec-2", json=OPK).status_code == 200
    bad = dict(OPK, id="rec-3", c=None)
    assert client.put("/api/records/rec-3", json=bad).status_code == 422  # ratio without measurements
    mixed = dict(URINE, id="rec-4", ratio=1.0)
    assert client.put("/api/records/rec-4", json=mixed).status_code == 422
    assert client.put("/api/records/other", json=URINE).json()["error"]["code"] == "id_mismatch"
    assert len(client.get("/api/records").json()["records"]) == 2
    assert len(client.get("/api/records?type=ovulation").json()["records"]) == 1
    assert len(client.get("/api/records?from=2026-11-21T00:00:00Z").json()["records"]) == 1
    p = client.patch("/api/records/rec-1", json={"notes": "morning sample"}).json()
    assert p["notes"] == "morning sample" and p["readings"][1]["source"] == "manual"
    assert client.delete("/api/records/rec-1").status_code == 204
    assert client.get("/api/records/rec-1").status_code == 404
    assert client.delete("/api/records").status_code == 204
    assert client.get("/api/records").json()["records"] == []


def test_images_follow_consent(client):
    register(client)
    client.patch("/api/profile", json={"consent_images": True})
    assert client.put("/api/records/rec-1", json=URINE).json()["image"].startswith("data:image/jpeg")
    client.patch("/api/profile", json={"consent_images": False})
    assert "image" not in client.get("/api/records/rec-1").json()


def test_users_are_isolated(client, make_client):
    register(client, email="a@example.com")
    client.put("/api/records/rec-1", json=URINE)
    client.post("/api/auth/logout")
    register(client, email="b@example.com")
    assert client.get("/api/records").json()["records"] == []
    assert client.get("/api/records/rec-1").status_code == 404
    assert client.put("/api/records/rec-1", json=URINE).status_code == 404  # cannot overwrite another user's id
    assert client.delete("/api/records/rec-1").status_code == 404


def test_journal_calendar_and_weekly_gaps(client):
    register(client)
    today = date.today()
    entries = [
        {"id": "j1", "date": today.isoformat(), "kind": "sleep", "hours": 6.5, "quality": 3},
        {"id": "j2", "date": today.isoformat(), "kind": "hydration", "glasses": 5},
        {"id": "j3", "date": today.isoformat(), "kind": "mood", "mood": 4, "stress": 2, "energy": 3},
        {"id": "j4", "date": (today - timedelta(days=2)).isoformat(), "kind": "period", "flow": "medium"},
        {"id": "j5", "date": today.isoformat(), "kind": "note", "text": "Felt good"},
    ]
    for e in entries:
        assert client.put(f"/api/journal/{e['id']}", json=e).status_code == 200, e
    future = {"id": "j9", "date": (today + timedelta(days=1)).isoformat(), "kind": "note", "text": "x"}
    assert client.put("/api/journal/j9", json=future).status_code == 422
    assert client.put("/api/journal/j8", json={"id": "j8", "date": today.isoformat(), "kind": "sleep"}).status_code == 422
    assert len(client.get("/api/journal").json()["entries"]) == 5
    cal = client.get(f"/api/calendar?month={today:%Y-%m}").json()
    assert len(cal["days"][today.isoformat()]["entries"]) == 4
    week = client.get("/api/lifestyle/weekly?days=7").json()["days"]
    assert len(week) == 7 and week[-1]["sleep_hours"] == 6.5 and week[-1]["energy"] == 3
    assert week[0]["sleep_hours"] is None  # missing days are gaps, not zero
    assert client.delete("/api/journal/j1").status_code == 204
    assert client.delete("/api/journal").status_code == 204
