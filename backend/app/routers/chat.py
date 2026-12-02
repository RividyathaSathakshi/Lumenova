from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Record, User
from ..schemas import ChatIn
from ..security import optional_user, rate_limit, require_csrf_header
from ..services import gemini

router = APIRouter(tags=["chat"], dependencies=[Depends(require_csrf_header), Depends(rate_limit("chat", 20))])


def _summary(r: Record) -> str:
    d = r.data or {}
    when = r.created_at.date().isoformat()
    if r.type == "ovulation":
        ratio = f", T/C {d['ratio']:.2f}" if d.get("ratio") is not None else ""
        return f"Ovulation test {when}: {d.get('category')}{ratio} ({r.method})"
    readings = "; ".join(f"{x['key']} {x['level']} ({x['source']})" for x in d.get("readings", []))
    return f"Urine test {when}: {readings or 'no readings'}"


@router.post("/chat", summary="Educational chatbot (Gemini)")
def chat(body: ChatIn, user: User | None = Depends(optional_user), db: Session = Depends(get_db)):
    context = None
    if body.share_records:
        if user and user.consent_health_data and body.record_ids:
            rows = db.query(Record).filter(Record.user_id == user.id, Record.id.in_(body.record_ids)).all()
            context = "\n".join(_summary(r) for r in rows) or None
        elif user is None:
            context = body.context
    return gemini.chat([m.model_dump() for m in body.messages], body.language, context)
