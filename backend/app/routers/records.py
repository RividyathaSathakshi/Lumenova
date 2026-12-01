"""Saved urine and OPK reports. Every query is scoped to the signed in user."""
from datetime import datetime

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from ..db import get_db
from ..errors import AppError
from ..models import Record, User
from ..schemas import RecordIn, RecordPatch
from ..security import health_consent, require_csrf_header

router = APIRouter(prefix="/records", tags=["records"], dependencies=[Depends(require_csrf_header)])

DATA_FIELDS = ["model", "boxes", "readings", "quality", "explanation", "c", "t", "ratio", "category", "marks"]


def record_out(r: Record) -> dict:
    out = {"id": r.id, "type": r.type, "method": r.method, "createdAt": r.created_at.isoformat(), "notes": r.notes, **(r.data or {})}
    if r.image:
        out["image"] = r.image
    return {k: v for k, v in out.items() if v is not None}


def _own(db: Session, user: User, record_id: str) -> Record:
    r = db.get(Record, record_id)
    if not r or r.user_id != user.id:
        raise AppError(404, "not_found", "Record not found.")
    return r


@router.get("", summary="List your records with optional filters")
def list_records(
    type: str | None = Query(default=None, pattern="^(urine|ovulation)$"),
    date_from: datetime | None = Query(default=None, alias="from"),
    date_to: datetime | None = Query(default=None, alias="to"),
    include_images: bool = False,
    user: User = Depends(health_consent),
    db: Session = Depends(get_db),
):
    q = db.query(Record).filter_by(user_id=user.id)
    if type:
        q = q.filter(Record.type == type)
    if date_from:
        q = q.filter(Record.created_at >= date_from)
    if date_to:
        q = q.filter(Record.created_at <= date_to)
    rows = [record_out(r) for r in q.order_by(Record.created_at.desc()).limit(1000)]
    if not include_images:
        for r in rows:
            r.pop("image", None)
    return {"records": rows}


@router.put("/{record_id}", summary="Create or replace a record")
def upsert(record_id: str, body: RecordIn, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    if body.id != record_id:
        raise AppError(422, "id_mismatch", "The record id in the path and body differ.")
    existing = db.get(Record, record_id)
    if existing and existing.user_id != user.id:
        raise AppError(404, "not_found", "Record not found.")
    image = body.image if user.consent_images else None
    data = {k: v for k, v in body.model_dump(mode="json").items() if k in DATA_FIELDS and v is not None}
    if existing:
        existing.type, existing.method, existing.created_at = body.type, body.method, body.createdAt
        existing.data, existing.notes, existing.image = data, body.notes, image
    else:
        db.add(Record(id=record_id, user_id=user.id, type=body.type, method=body.method, created_at=body.createdAt, data=data, notes=body.notes, image=image))
    db.commit()
    return record_out(db.get(Record, record_id))


@router.get("/{record_id}")
def get_record(record_id: str, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    return record_out(_own(db, user, record_id))


@router.patch("/{record_id}")
def patch_record(record_id: str, body: RecordPatch, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    r = _own(db, user, record_id)
    data = dict(r.data or {})
    if body.readings is not None:
        if r.type != "urine":
            raise AppError(422, "wrong_type", "Only urine records have readings.")
        data["readings"] = [x.model_dump(mode="json", exclude_none=True) for x in body.readings]
    if body.explanation is not None:
        data["explanation"] = body.explanation.model_dump(mode="json")
    r.data = data
    if "notes" in body.model_fields_set:
        r.notes = body.notes
    db.commit()
    return record_out(r)


@router.delete("/{record_id}", status_code=204)
def delete_record(record_id: str, response: Response, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    db.delete(_own(db, user, record_id))
    db.commit()
    response.status_code = 204
    return response


@router.delete("", status_code=204, summary="Delete all of your records")
def delete_all(response: Response, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    db.query(Record).filter_by(user_id=user.id).delete()
    db.commit()
    response.status_code = 204
    return response
