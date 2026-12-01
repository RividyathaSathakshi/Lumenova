"""Evaluate a model on the held out test split.

python -m ml.evaluate <dataset_dir> --model lumenova-strips/1 [--predictions preds.json] --out ml/reports/x.json

Predictions come from Roboflow hosted inference (needs ROBOFLOW_API_KEY), or from a JSON
file {"<file name>": [{"label","confidence","x","y","w","h"}]} produced elsewhere. Metrics
are computed with app.services.metrics, the same code the comparison API uses. Users'
personal images are never part of this: only the curated, consented dataset is used."""
from __future__ import annotations

import argparse
import base64
import io
import json
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

from app.services import roboflow
from app.services.metrics import dataset_metrics

from .dataset import fingerprint, load


def predict_with_roboflow(path: Path) -> list[dict]:
    with Image.open(path) as im:
        im = im.convert("RGB")
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=92)
        dets, _ = roboflow.infer(base64.b64encode(buf.getvalue()).decode(), im.width, im.height)
    return [{"label": d.label, "confidence": d.confidence, "x": d.x, "y": d.y, "w": d.w, "h": d.h} for d in dets]


def run(dataset: str, model: str, predictions: str | None = None, classes: list[str] | None = None) -> dict:
    test = [i for i in load(dataset) if i.split == "test"]
    if not test:
        raise SystemExit("The dataset has no test split.")
    preds_file = json.loads(Path(predictions).read_text()) if predictions else None
    images = []
    for it in test:
        preds = preds_file.get(it.path.name, []) if preds_file is not None else predict_with_roboflow(it.path)
        keep = set(classes) if classes else None
        images.append({
            "image": it.path.name,
            "preds": [p for p in preds if keep is None or p["label"].lower() in keep],
            "refs": [r for r in it.boxes if keep is None or r["label"].lower() in keep],
        })
    m = dataset_metrics(images, classes)
    return {
        "model": model,
        "test_fingerprint": fingerprint(test),
        "test_images": len(test),
        "classes": classes,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "source": "predictions_file" if predictions else "roboflow_hosted",
        **m,
    }


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("dataset")
    ap.add_argument("--model", required=True)
    ap.add_argument("--predictions")
    ap.add_argument("--classes", default="glucose,ketone", help="comma separated; empty for all")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    classes = [c.strip().lower() for c in a.classes.split(",") if c.strip()] or None
    r = run(a.dataset, a.model, a.predictions, classes)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(r, indent=2))
    print(json.dumps(r["overall"], indent=2))


if __name__ == "__main__":
    main()
