"""Dataset quality checks.

python -m ml.qc <dataset_dir> [--json report.json]

Reports images per split and class, images without labels, unreadable images, boxes that
are degenerate or outside the image, near duplicate images, and duplicates shared between
splits (leakage that would inflate test scores)."""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict

from PIL import Image

from .dataset import SPLITS, dhash, load

DUP_BITS = 4  # dHash Hamming distance treated as a near duplicate


def run(root: str) -> dict:
    items = load(root)
    report: dict = {"images": {}, "boxes_per_class": {}, "unlabelled": [], "unreadable": [], "bad_boxes": [], "duplicates": [], "leakage": []}
    for s in SPLITS:
        report["images"][s] = sum(1 for i in items if i.split == s)
    per_class: dict[str, Counter] = defaultdict(Counter)
    hashes = []
    for it in items:
        try:
            with Image.open(it.path) as im:
                im.verify()
            hashes.append((dhash(it.path), it))
        except Exception:
            report["unreadable"].append(str(it.path))
            continue
        if not it.boxes:
            report["unlabelled"].append(f"{it.split}/{it.path.name}")
        for b in it.boxes:
            per_class[b["label"]][it.split] += 1
            if b["w"] <= 0 or b["h"] <= 0 or b["x"] < -0.01 or b["y"] < -0.01 or b["x"] + b["w"] > 1.01 or b["y"] + b["h"] > 1.01:
                report["bad_boxes"].append({"image": f"{it.split}/{it.path.name}", **b})
    report["boxes_per_class"] = {k: dict(v) for k, v in sorted(per_class.items())}
    for i in range(len(hashes)):
        for j in range(i + 1, len(hashes)):
            if bin(hashes[i][0] ^ hashes[j][0]).count("1") <= DUP_BITS:
                a, b = hashes[i][1], hashes[j][1]
                pair = {"a": f"{a.split}/{a.path.name}", "b": f"{b.split}/{b.path.name}"}
                (report["leakage"] if a.split != b.split else report["duplicates"]).append(pair)
    report["ok"] = not (report["unreadable"] or report["bad_boxes"] or report["leakage"])
    return report


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("dataset")
    ap.add_argument("--json")
    a = ap.parse_args()
    r = run(a.dataset)
    print(json.dumps({k: (v if not isinstance(v, list) else len(v)) for k, v in r.items()}, indent=2))
    if a.json:
        open(a.json, "w").write(json.dumps(r, indent=2))
    raise SystemExit(0 if r["ok"] else 1)


if __name__ == "__main__":
    main()
