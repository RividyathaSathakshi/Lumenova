"""Read a Roboflow COCO export: <root>/{train,valid,test}/_annotations.coco.json + images."""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path

from PIL import Image

SPLITS = ("train", "valid", "test")


@dataclass
class Item:
    split: str
    path: Path
    width: int
    height: int
    boxes: list[dict] = field(default_factory=list)  # label, x, y, w, h as fractions


def load(root: str | Path) -> list[Item]:
    root = Path(root)
    items: list[Item] = []
    for split in SPLITS:
        ann = root / split / "_annotations.coco.json"
        if not ann.exists():
            continue
        coco = json.loads(ann.read_text())
        cats = {c["id"]: c["name"] for c in coco.get("categories", [])}
        by_img: dict[int, list[dict]] = {}
        for a in coco.get("annotations", []):
            by_img.setdefault(a["image_id"], []).append(a)
        for im in coco.get("images", []):
            w, h = im["width"], im["height"]
            boxes = []
            for a in by_img.get(im["id"], []):
                x, y, bw, bh = a["bbox"]
                boxes.append({"label": cats.get(a["category_id"], str(a["category_id"])), "x": x / w, "y": y / h, "w": bw / w, "h": bh / h})
            items.append(Item(split, root / split / im["file_name"], w, h, boxes))
    return items


def dhash(path: Path, size: int = 8) -> int:
    """Difference hash: robust to resizing and recompression, used to find near duplicates."""
    with Image.open(path) as im:
        g = im.convert("L").resize((size + 1, size))
        px = list(g.getdata())
    bits = 0
    for row in range(size):
        for col in range(size):
            left, right = px[row * (size + 1) + col], px[row * (size + 1) + col + 1]
            bits = (bits << 1) | (left > right)
    return bits


def fingerprint(items: list[Item]) -> str:
    """Identifies an exact test set, so two models are only compared on the same images."""
    h = hashlib.sha256()
    for it in sorted(items, key=lambda i: i.path.name):
        h.update(it.path.name.encode())
        h.update(hashlib.sha256(it.path.read_bytes()).digest())
    return h.hexdigest()
