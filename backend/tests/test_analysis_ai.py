import io
import json

import httpx
from PIL import Image, ImageDraw

from app.services import gemini, roboflow

from .conftest import mock_transport, register


def test_quality_and_bad_files(client, sample_jpeg):
    q = client.post("/api/images/quality", files={"file": ("s.jpg", sample_jpeg, "image/jpeg")}).json()
    assert q["quality"]["width"] == 960 and q["quality"]["issues"] == [] and len(q["image_sha256"]) == 64
    bad = client.post("/api/images/quality", files={"file": ("x.jpg", b"not an image", "image/jpeg")})
    assert bad.status_code == 415
    dark = io.BytesIO()
    Image.new("RGB", (400, 300), (10, 10, 10)).save(dark, "JPEG")
    assert "dark" in client.post("/api/images/quality", files={"file": ("d.jpg", dark.getvalue(), "image/jpeg")}).json()["quality"]["issues"]


def test_urine_without_key_is_not_faked(client, sample_jpeg):
    r = client.post("/api/analysis/urine", files={"file": ("s.jpg", sample_jpeg, "image/jpeg")})
    assert r.status_code == 503 and r.json()["error"]["code"] == "roboflow_not_configured"


def test_urine_with_recorded_model_output(make_client, sample_jpeg, recorded_roboflow):
    c = make_client(ROBOFLOW_API_KEY="test-key")
    seen = {}

    def handler(request: httpx.Request):
        seen["url"] = str(request.url)
        seen["body"] = request.content[:20]
        return httpx.Response(200, json=recorded_roboflow)

    roboflow.set_transport(mock_transport(handler))
    r = c.post("/api/analysis/urine", files={"file": ("s.jpg", sample_jpeg, "image/jpeg")}).json()
    assert "serverless.roboflow.com/lumenova-strips/1" in seen["url"]
    assert r["status"] == "ok" and set(r["pads"]) == {"glucose", "ketone"}
    g = r["pads"]["glucose"]
    assert abs(g["confidence"] - 0.8416) < 1e-3
    assert abs(g["box"]["x"] - (747 - 45) / 3024) < 1e-6 and abs(g["box"]["w"] - 90 / 3024) < 1e-6
    assert r["model"]["resolved"] == "sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1"
    assert "protein" in r["unsupported_parameters"] and r["supported_parameters"] == ["glucose", "ketone"]
    assert "test-key" not in json.dumps(r)


def test_urine_no_pads_and_errors(make_client, sample_jpeg):
    c = make_client(ROBOFLOW_API_KEY="k")
    roboflow.set_transport(mock_transport(lambda req: httpx.Response(200, json={"predictions": [], "image": {"width": 960, "height": 1280}})))
    assert c.post("/api/analysis/urine", files={"file": ("s.jpg", sample_jpeg, "image/jpeg")}).json()["status"] == "no_pads"
    roboflow.set_transport(mock_transport(lambda req: httpx.Response(429)))
    assert c.post("/api/analysis/urine", files={"file": ("s.jpg", sample_jpeg, "image/jpeg")}).status_code == 429

    def timeout(req):
        raise httpx.ReadTimeout("slow", request=req)

    roboflow.set_transport(mock_transport(timeout))
    assert c.post("/api/analysis/urine", files={"file": ("s.jpg", sample_jpeg, "image/jpeg")}).json()["error"]["code"] == "roboflow_timeout"


def test_opk_measurement(client):
    img = Image.new("RGB", (900, 300), (246, 246, 244))
    d = ImageDraw.Draw(img)
    d.rectangle([380, 110, 394, 190], fill=(165, 70, 120))
    d.rectangle([520, 110, 534, 190], fill=(185, 95, 140))
    buf = io.BytesIO()
    img.save(buf, "PNG")
    form = {"c_x": 527 / 900, "c_y": 0.5, "t_x": 387 / 900, "t_y": 0.5}
    r = client.post("/api/analysis/opk", files={"file": ("lh.png", buf.getvalue(), "image/png")}, data=form).json()
    assert r["ratio"] > 1 and r["category"] == "Peak" and r["thresholds"]["validated"] is False
    blank = dict(form, c_x=0.05)
    assert client.post("/api/analysis/opk", files={"file": ("lh.png", buf.getvalue(), "image/png")}, data=blank).json()["error"]["code"] == "control_line_not_found"


EXPLAIN = {"test_type": "urine", "measurements": [{"parameter": "glucose", "value": "Trace", "source": "camera"}]}


def _gemini_reply(payload):
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]})


def test_explain_not_configured(client):
    assert client.post("/api/analysis/explain", json=EXPLAIN).json()["error"]["code"] == "gemini_not_configured"


def test_explain_drops_unmeasured_items(make_client):
    c = make_client(GEMINI_API_KEY="g-key")
    seen = {}

    def handler(req):
        seen["headers"] = dict(req.headers)
        seen["body"] = json.loads(req.content)
        return _gemini_reply({
            "summary": "A small amount of glucose was seen.",
            "items": [{"parameter": "glucose", "explanation": "Trace means a small amount."},
                      {"parameter": "protein", "explanation": "Invented value."}],
            "next_steps": ["Repeat on another day."],
            "uncertainty": "Lighting can change colours.",
        })

    gemini.set_transport(mock_transport(handler))
    r = c.post("/api/analysis/explain", json=EXPLAIN).json()
    assert [i["parameter"] for i in r["items"]] == ["glucose"]
    assert r["checks"]["dropped_unmeasured_items"] == 1 and r["source"] == "gemini"
    assert seen["headers"]["x-goog-api-key"] == "g-key"
    assert seen["body"]["generationConfig"]["responseMimeType"] == "application/json"
    assert "Never diagnose" in seen["body"]["systemInstruction"]["parts"][0]["text"]
    assert "g-key" not in json.dumps(r)


def test_gemini_errors_mapped(make_client):
    c = make_client(GEMINI_API_KEY="g")
    for status, code in [(429, "gemini_rate_limited"), (404, "gemini_model_not_found"), (500, "gemini_error")]:
        gemini.set_transport(mock_transport(lambda req, s=status: httpx.Response(s, json={})))
        assert c.post("/api/analysis/explain", json=EXPLAIN).json()["error"]["code"] == code
    gemini.set_transport(mock_transport(lambda req: httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "not json"}]}}]})))
    assert c.post("/api/analysis/explain", json=EXPLAIN).json()["error"]["code"] == "gemini_bad_json"


def test_chat_shares_only_own_selected_records(make_client):
    c = make_client(GEMINI_API_KEY="g")
    seen = {}

    def handler(req):
        seen["system"] = json.loads(req.content)["systemInstruction"]["parts"][0]["text"]
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "Hello"}]}}]})

    gemini.set_transport(mock_transport(handler))
    register(c, email="a@example.com")
    c.put("/api/records/mine", json={"id": "mine", "type": "ovulation", "method": "manual", "createdAt": "2026-11-21T09:00:00Z", "category": "Rising"})
    msg = {"messages": [{"role": "user", "text": "What does Rising mean?"}], "language": "kn"}
    assert c.post("/api/chat", json=msg).json()["reply"] == "Hello"
    assert "has not shared" in seen["system"] and "Kannada" in seen["system"]
    c.post("/api/chat", json={**msg, "share_records": True, "record_ids": ["mine"]})
    assert "Ovulation test 2026-11-21: Rising" in seen["system"]
    bad = {"messages": [{"role": "model", "text": "hi"}]}
    assert c.post("/api/chat", json=bad).status_code == 422
