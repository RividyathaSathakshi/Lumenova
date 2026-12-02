"""Computer vision vs Gemini comparison. Each output is stored separately and compared
against human reviewed reference boxes when they are supplied."""
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from ..db import get_db
from ..errors import AppError
from ..models import Comparison, User
from ..schemas import ComparisonIn
from ..security import health_consent, require_csrf_header
from ..services.metrics import gemini_consistency, match, prf

router = APIRouter(prefix="/comparisons", tags=["evaluation"], dependencies=[Depends(require_csrf_header)])


def out(c: Comparison) -> dict:
    return {
        "id": c.id,
        "createdAt": c.created_at.isoformat(),
        "image_sha256": c.image_sha256,
        "model": c.model,
        "detections": c.detections,
        "colour": c.colour,
        "gemini": c.gemini,
        "reference": c.reference,
        "report": c.report,
    }


@router.post("", status_code=201)
def create(body: ComparisonIn, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    dets = [d.model_dump() for d in body.detections]
    report: dict = {
        "notice": "Agreement between the model, the colour analysis and Gemini is not evidence of medical accuracy.",
        "detection": None,
        "gemini": gemini_consistency(body.gemini.model_dump() if body.gemini else None, [r.model_dump() for r in body.colour]),
        "disagreements": [],
    }
    if body.reference is not None:
        refs = [r.model_dump() for r in body.reference]
        m = match(dets, refs, body.iou_threshold)
        report["detection"] = {**prf(m["tp"], m["fp"], m["fn"]), **{k: m[k] for k in ("tp", "fp", "fn", "pairs")}, "iou_threshold": body.iou_threshold}
        report["disagreements"] += [{"type": "false_positive", "label": d["label"]} for d in m["false_positives"]]
        report["disagreements"] += [{"type": "missed", "label": d["label"]} for d in m["missed"]]
    report["disagreements"] += [{"type": f"gemini_{i['type']}", **i} for i in report["gemini"].get("issues", [])]
    c = Comparison(
        user_id=user.id,
        image_sha256=body.image_sha256,
        model=body.model,
        detections=dets,
        colour=[r.model_dump(mode="json", exclude_none=True) for r in body.colour],
        gemini=body.gemini.model_dump(mode="json") if body.gemini else None,
        reference=[r.model_dump() for r in body.reference] if body.reference is not None else None,
        report=report,
    )
    db.add(c)
    db.commit()
    return out(c)


@router.get("")
def list_comparisons(user: User = Depends(health_consent), db: Session = Depends(get_db)):
    rows = db.query(Comparison).filter_by(user_id=user.id).order_by(Comparison.created_at.desc()).limit(200)
    return {"comparisons": [out(c) for c in rows]}


@router.delete("/{comparison_id}", status_code=204)
def delete(comparison_id: str, response: Response, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    c = db.get(Comparison, comparison_id)
    if not c or c.user_id != user.id:
        raise AppError(404, "not_found", "Comparison not found.")
    db.delete(c)
    db.commit()
    response.status_code = 204
    return response
