"""Model version history with an approval gate and rollback.

python -m ml.registry list
python -m ml.registry register <model_id> <eval_report.json>
python -m ml.registry compare <candidate_id> [--baseline <id>]
python -m ml.registry approve <candidate_id> --by "<name>" [--baseline <id>]
python -m ml.registry activate <model_id>
python -m ml.registry rollback

Nothing here deploys a model by itself. `activate` records the decision and prints the one
environment change (ROBOFLOW_MODEL) a person applies and restarts the backend with. The
currently active model stays in place until a candidate passes comparison and is approved."""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

REGISTRY = Path(__file__).parent / "registry.json"
METRICS = ["precision", "recall", "f1", "map50", "map50_95"]
# A candidate may not be worse than the baseline by more than this on any metric.
TOLERANCE = 0.01


def load(path: Path = REGISTRY) -> dict:
    return json.loads(path.read_text()) if path.exists() else {"models": [], "active": None, "history": []}


def save(reg: dict, path: Path = REGISTRY) -> None:
    path.write_text(json.dumps(reg, indent=2) + "\n")


def _find(reg: dict, model_id: str) -> dict:
    for m in reg["models"]:
        if m["id"] == model_id:
            return m
    raise SystemExit(f"Unknown model {model_id}. Register it first.")


def register(reg: dict, model_id: str, report: dict) -> dict:
    if any(m["id"] == model_id for m in reg["models"]):
        raise SystemExit(f"{model_id} is already registered.")
    reg["models"].append({
        "id": model_id,
        "status": "candidate",
        "registered_at": datetime.now(timezone.utc).isoformat(),
        "test_fingerprint": report["test_fingerprint"],
        "metrics": report["overall"],
        "per_class": report.get("per_class", {}),
    })
    return reg


def compare(reg: dict, candidate_id: str, baseline_id: str | None = None) -> dict:
    cand = _find(reg, candidate_id)
    base = _find(reg, baseline_id or reg["active"]) if (baseline_id or reg["active"]) else None
    if base is None:
        return {"candidate": candidate_id, "baseline": None, "passes": True, "reason": "No baseline yet; first model."}
    if cand["test_fingerprint"] != base["test_fingerprint"]:
        return {"candidate": candidate_id, "baseline": base["id"], "passes": False, "reason": "Different test sets. Evaluate both on the same held out test split."}
    deltas = {k: round((cand["metrics"].get(k) or 0) - (base["metrics"].get(k) or 0), 4) for k in METRICS}
    worse = [k for k, d in deltas.items() if d < -TOLERANCE]
    return {
        "candidate": candidate_id,
        "baseline": base["id"],
        "deltas": deltas,
        "passes": not worse,
        "reason": "Not worse than the baseline on any metric." if not worse else f"Worse on: {', '.join(worse)}.",
    }


def approve(reg: dict, candidate_id: str, by: str, baseline_id: str | None = None) -> dict:
    result = compare(reg, candidate_id, baseline_id)
    if not result["passes"]:
        raise SystemExit(f"Not approved: {result['reason']}")
    m = _find(reg, candidate_id)
    m.update(status="approved", approved_by=by, approved_at=datetime.now(timezone.utc).isoformat(), comparison=result)
    return reg


def activate(reg: dict, model_id: str) -> dict:
    m = _find(reg, model_id)
    if m["status"] not in ("approved", "active", "retired"):
        raise SystemExit(f"{model_id} has not been approved.")
    for other in reg["models"]:
        if other["status"] == "active":
            other["status"] = "retired"
    m["status"] = "active"
    reg["history"].append({"active": model_id, "previous": reg["active"], "at": datetime.now(timezone.utc).isoformat()})
    reg["active"] = model_id
    return reg


def rollback(reg: dict) -> dict:
    if not reg["history"] or not reg["history"][-1]["previous"]:
        raise SystemExit("There is no previous model to roll back to.")
    return activate(reg, reg["history"][-1]["previous"])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list")
    r = sub.add_parser("register"); r.add_argument("model_id"); r.add_argument("report")
    c = sub.add_parser("compare"); c.add_argument("candidate"); c.add_argument("--baseline")
    a = sub.add_parser("approve"); a.add_argument("candidate"); a.add_argument("--by", required=True); a.add_argument("--baseline")
    act = sub.add_parser("activate"); act.add_argument("model_id")
    sub.add_parser("rollback")
    args = ap.parse_args()
    reg = load()
    if args.cmd == "list":
        print(json.dumps(reg, indent=2))
        return
    if args.cmd == "compare":
        print(json.dumps(compare(reg, args.candidate, args.baseline), indent=2))
        return
    if args.cmd == "register":
        reg = register(reg, args.model_id, json.loads(Path(args.report).read_text()))
    elif args.cmd == "approve":
        reg = approve(reg, args.candidate, args.by, args.baseline)
    elif args.cmd == "activate":
        reg = activate(reg, args.model_id)
    elif args.cmd == "rollback":
        reg = rollback(reg)
    save(reg)
    if args.cmd in ("activate", "rollback"):
        print(f"Set ROBOFLOW_MODEL={reg['active']} in .env and restart the backend (docker compose up -d backend).")
    else:
        print("Saved.")


if __name__ == "__main__":
    main()
