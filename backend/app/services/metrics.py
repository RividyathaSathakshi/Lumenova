"""Detection metrics shared by the comparison API and the ml/ evaluation scripts.

Boxes are dicts with label, x, y, w, h (fractions, top left origin) and, for predictions,
confidence. Agreement between two AI systems is never treated as medical accuracy: these
numbers only describe how well pads were located against human reviewed annotations."""
from __future__ import annotations

import re
from collections import defaultdict

import numpy as np


def iou(a: dict, b: dict) -> float:
    ax2, ay2, bx2, by2 = a["x"] + a["w"], a["y"] + a["h"], b["x"] + b["w"], b["y"] + b["h"]
    iw = max(0.0, min(ax2, bx2) - max(a["x"], b["x"]))
    ih = max(0.0, min(ay2, by2) - max(a["y"], b["y"]))
    inter = iw * ih
    union = a["w"] * a["h"] + b["w"] * b["h"] - inter
    return min(1.0, inter / union) if union > 0 else 0.0


def norm_label(label: str) -> str:
    return label.strip().lower()


def match(preds: list[dict], refs: list[dict], threshold: float = 0.5) -> dict:
    """Greedy matching by confidence within each class. Returns TP/FP/FN and pairs."""
    used: set[int] = set()
    pairs, fps = [], []
    for p in sorted(preds, key=lambda d: -d.get("confidence", 0)):
        best, best_iou = None, threshold
        for j, r in enumerate(refs):
            if j in used or norm_label(r["label"]) != norm_label(p["label"]):
                continue
            v = iou(p, r)
            if v >= best_iou:
                best, best_iou = j, v
        if best is None:
            fps.append(p)
        else:
            used.add(best)
            pairs.append({"label": norm_label(p["label"]), "iou": round(best_iou, 3), "confidence": p.get("confidence")})
    fns = [r for j, r in enumerate(refs) if j not in used]
    return {"tp": len(pairs), "fp": len(fps), "fn": len(fns), "pairs": pairs, "false_positives": fps, "missed": fns}


def prf(tp: int, fp: int, fn: int) -> dict:
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * p * r / (p + r) if p + r else 0.0
    return {"precision": round(p, 4), "recall": round(r, 4), "f1": round(f1, 4)}


def _ap(scores_tp: list[tuple[float, bool]], n_ref: int) -> float:
    """All point interpolated average precision (COCO style area under the PR curve)."""
    if n_ref == 0:
        return float("nan")
    scores_tp.sort(key=lambda s: -s[0])
    tp = np.cumsum([1 if t else 0 for _, t in scores_tp])
    fp = np.cumsum([0 if t else 1 for _, t in scores_tp])
    if len(tp) == 0:
        return 0.0
    recall = tp / n_ref
    precision = tp / np.maximum(tp + fp, 1e-9)
    mrec = np.concatenate([[0.0], recall, [1.0]])
    mpre = np.concatenate([[1.0], precision, [0.0]])
    for i in range(len(mpre) - 2, -1, -1):
        mpre[i] = max(mpre[i], mpre[i + 1])
    idx = np.where(mrec[1:] != mrec[:-1])[0]
    return float(np.sum((mrec[idx + 1] - mrec[idx]) * mpre[idx + 1]))


def dataset_metrics(images: list[dict], classes: list[str] | None = None) -> dict:
    """images: [{"preds": [...], "refs": [...]}]. Returns per class and overall metrics:
    precision, recall, F1 at IoU 0.5 and confidence as given, mAP50 and mAP50-95."""
    labels = sorted({norm_label(b["label"]) for im in images for b in im["refs"]} | set(classes or []))
    thresholds = [round(0.5 + 0.05 * i, 2) for i in range(10)]
    per_class: dict[str, dict] = {}
    totals = defaultdict(int)
    for c in labels:
        n_ref = sum(1 for im in images for r in im["refs"] if norm_label(r["label"]) == c)
        aps = []
        for t in thresholds:
            scored: list[tuple[float, bool]] = []
            for im in images:
                preds = [p for p in im["preds"] if norm_label(p["label"]) == c]
                refs = [r for r in im["refs"] if norm_label(r["label"]) == c]
                m = match(preds, refs, t)
                matched_conf = [pp["confidence"] for pp in m["pairs"]]
                scored += [(cf, True) for cf in matched_conf] + [(fp.get("confidence", 0), False) for fp in m["false_positives"]]
            aps.append(_ap(scored, n_ref))
        m50 = [match([p for p in im["preds"] if norm_label(p["label"]) == c], [r for r in im["refs"] if norm_label(r["label"]) == c], 0.5) for im in images]
        tp, fp, fn = sum(x["tp"] for x in m50), sum(x["fp"] for x in m50), sum(x["fn"] for x in m50)
        totals["tp"] += tp
        totals["fp"] += fp
        totals["fn"] += fn
        per_class[c] = {**prf(tp, fp, fn), "map50": round(aps[0], 4), "map50_95": round(float(np.nanmean(aps)), 4), "references": n_ref}
    valid = [v for v in per_class.values() if v["references"]]
    overall = {
        **prf(totals["tp"], totals["fp"], totals["fn"]),
        "map50": round(float(np.mean([v["map50"] for v in valid])), 4) if valid else None,
        "map50_95": round(float(np.mean([v["map50_95"] for v in valid])), 4) if valid else None,
        "images": len(images),
    }
    return {"overall": overall, "per_class": per_class}


FORBIDDEN = re.compile(
    r"\b(you have|you are diagnosed|diagnos(is|ed) (of|with)|take \d|mg\b|dose|dosage|prescri(be|ption)|insulin|metformin|antibiotic|guarantee)",
    re.I,
)


def gemini_consistency(explanation: dict | None, measured: list[dict]) -> dict:
    """Checks an explanation against what was actually measured. It flags parameters the
    explanation mentions that were not measured, levels that differ from the measurement,
    and wording that sounds like a diagnosis or a prescription."""
    if not explanation:
        return {"checked": False}
    measured_map = {m["key"]: m["level"] for m in measured}
    text = " ".join(
        [explanation.get("summary", ""), explanation.get("uncertainty", "")]
        + [i.get("explanation", "") for i in explanation.get("items", [])]
        + list(explanation.get("next_steps", []))
    )
    issues = []
    for item in explanation.get("items", []):
        p = str(item.get("parameter", "")).lower().rstrip("s")
        if not any(p.startswith(k[:4]) for k in measured_map):
            issues.append({"type": "unmeasured_parameter", "parameter": item.get("parameter")})
    levels = {"negative", "trace", "1+", "2+", "3+", "4+", "positive"}
    for key, level in measured_map.items():
        for item in explanation.get("items", []):
            if str(item.get("parameter", "")).lower().startswith(key[:4]):
                said = {lv for lv in levels if re.search(rf"(?<![\w+]){re.escape(lv)}(?![\w+])", item.get("explanation", "").lower())}
                if said and level.lower() not in said:
                    issues.append({"type": "level_mismatch", "parameter": key, "measured": level, "mentioned": sorted(said)})
    if FORBIDDEN.search(text):
        issues.append({"type": "unsafe_wording", "match": FORBIDDEN.search(text).group(0)})
    return {"checked": True, "consistent": not issues, "issues": issues}
