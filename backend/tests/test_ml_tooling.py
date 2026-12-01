import json

import pytest
from PIL import Image, ImageDraw

from ml import evaluate, qc, registry


def _img(path, seed, size=(320, 240)):
    im = Image.new("RGB", size, (240, 240, 236))
    d = ImageDraw.Draw(im)
    for k in range(6):
        x = (seed * 37 + k * 50) % 280
        d.rectangle([x, 60 + (seed * 13 + k * 17) % 120, x + 20, 80 + (seed * 13 + k * 17) % 120], fill=((seed * 40 + k * 30) % 255, 120, 90))
    im.save(path)


def _split(root, split, names, boxes):
    (root / split).mkdir(parents=True)
    images, anns = [], []
    for i, (name, seed) in enumerate(names):
        _img(root / split / name, seed)
        images.append({"id": i, "file_name": name, "width": 320, "height": 240})
        for j, (cat, bbox) in enumerate(boxes):
            anns.append({"id": i * 10 + j, "image_id": i, "category_id": cat, "bbox": bbox})
    coco = {"images": images, "annotations": anns, "categories": [{"id": 0, "name": "glucose"}, {"id": 1, "name": "ketone"}]}
    (root / split / "_annotations.coco.json").write_text(json.dumps(coco))


@pytest.fixture()
def dataset(tmp_path):
    boxes = [(0, [64, 120, 16, 12]), (1, [96, 120, 16, 12])]
    _split(tmp_path, "train", [("a.jpg", 1), ("b.jpg", 2), ("b_copy.jpg", 2)], boxes)
    _split(tmp_path, "test", [("t1.jpg", 5), ("leak.jpg", 1)], boxes)
    return tmp_path


def test_qc_finds_duplicates_and_leakage(dataset):
    r = qc.run(str(dataset))
    assert r["images"] == {"train": 3, "valid": 0, "test": 2}
    assert r["boxes_per_class"]["glucose"] == {"train": 3, "test": 2}
    assert {"a": "train/b.jpg", "b": "train/b_copy.jpg"} in r["duplicates"]
    assert any("leak.jpg" in p["b"] for p in r["leakage"]) and r["ok"] is False


def test_evaluate_registry_gate_and_rollback(dataset, tmp_path, monkeypatch):
    perfect = {n: [{"label": "glucose", "confidence": 0.9, "x": 0.2, "y": 0.5, "w": 0.05, "h": 0.05},
                   {"label": "ketone", "confidence": 0.8, "x": 0.3, "y": 0.5, "w": 0.05, "h": 0.05}] for n in ("t1.jpg", "leak.jpg")}
    worse = {n: [perfect[n][0]] for n in perfect}
    (tmp_path / "p1.json").write_text(json.dumps(perfect))
    (tmp_path / "p2.json").write_text(json.dumps(worse))
    r1 = evaluate.run(str(dataset), "strips/1", str(tmp_path / "p1.json"), ["glucose", "ketone"])
    r2 = evaluate.run(str(dataset), "strips/2", str(tmp_path / "p2.json"), ["glucose", "ketone"])
    assert r1["overall"]["map50"] == 1 and r2["overall"]["recall"] == 0.5
    assert r1["test_fingerprint"] == r2["test_fingerprint"]

    reg = {"models": [], "active": None, "history": []}
    reg = registry.register(reg, "strips/1", r1)
    reg = registry.approve(reg, "strips/1", by="reviewer")
    reg = registry.activate(reg, "strips/1")
    reg = registry.register(reg, "strips/2", r2)
    result = registry.compare(reg, "strips/2")
    assert result["passes"] is False and "recall" in result["reason"]
    with pytest.raises(SystemExit):
        registry.approve(reg, "strips/2", by="reviewer")
    with pytest.raises(SystemExit):
        registry.activate(reg, "strips/2")  # cannot deploy unapproved
    assert reg["active"] == "strips/1"

    r3 = dict(r1, model="strips/3", test_fingerprint="different")
    reg = registry.register(reg, "strips/3", r3)
    assert "Different test sets" in registry.compare(reg, "strips/3")["reason"]

    r4 = dict(r1, model="strips/4")
    reg = registry.register(reg, "strips/4", r4)
    reg = registry.approve(reg, "strips/4", by="reviewer")
    reg = registry.activate(reg, "strips/4")
    assert reg["active"] == "strips/4"
    reg = registry.rollback(reg)
    assert reg["active"] == "strips/1"
