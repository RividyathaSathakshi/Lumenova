from app.services.metrics import dataset_metrics, gemini_consistency, iou, match

from .conftest import register

G = {"label": "glucose", "x": 0.2, "y": 0.5, "w": 0.04, "h": 0.03}
K = {"label": "ketone", "x": 0.3, "y": 0.5, "w": 0.04, "h": 0.03}


def test_iou_and_match():
    assert iou(G, G) == 1.0 and iou(G, K) == 0.0
    m = match([dict(G, confidence=0.9), dict(K, x=0.6, confidence=0.8)], [G, K])
    assert (m["tp"], m["fp"], m["fn"]) == (1, 1, 1)


def test_dataset_metrics_perfect_and_partial():
    perfect = dataset_metrics([{"preds": [dict(G, confidence=0.9), dict(K, confidence=0.8)], "refs": [G, K]}])
    assert perfect["overall"]["precision"] == 1 and perfect["overall"]["map50"] == 1 and perfect["overall"]["map50_95"] == 1
    partial = dataset_metrics([{"preds": [dict(G, confidence=0.9)], "refs": [G, K]}])
    assert partial["per_class"]["ketone"]["recall"] == 0 and partial["overall"]["recall"] == 0.5


def test_gemini_consistency_flags():
    measured = [{"key": "glucose", "level": "Trace"}]
    ok = gemini_consistency({"summary": "", "items": [{"parameter": "glucose", "explanation": "Trace is a small amount."}], "next_steps": []}, measured)
    assert ok["consistent"]
    bad = gemini_consistency(
        {"summary": "You have diabetes, take 500 mg.", "items": [{"parameter": "Glucose", "explanation": "This is 2+."}, {"parameter": "protein", "explanation": ""}], "next_steps": []},
        measured,
    )
    kinds = {i["type"] for i in bad["issues"]}
    assert kinds == {"unmeasured_parameter", "level_mismatch", "unsafe_wording"}


def test_comparison_endpoint(client):
    register(client)
    body = {
        "image_sha256": "a" * 64,
        "model": "lumenova-strips/1",
        "detections": [dict(G, confidence=0.84)],
        "colour": [{"key": "glucose", "level": "Negative", "tone": "normal", "source": "camera"}],
        "gemini": {"summary": "Negative glucose.", "items": [{"parameter": "glucose", "explanation": "Negative."}], "next_steps": [], "uncertainty": "", "model": "gemini-2.5-flash", "source": "gemini"},
        "reference": [G, K],
    }
    r = client.post("/api/comparisons", json=body).json()
    assert r["report"]["detection"]["tp"] == 1 and r["report"]["detection"]["fn"] == 1
    assert {"type": "missed", "label": "ketone"} in r["report"]["disagreements"]
    assert r["report"]["gemini"]["consistent"] is True
    assert "not evidence of medical accuracy" in r["report"]["notice"]
    assert len(client.get("/api/comparisons").json()["comparisons"]) == 1
