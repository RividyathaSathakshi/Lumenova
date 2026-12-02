"""Calendar and lifestyle entries, plus month and weekly views built from real entries only."""
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from ..db import get_db
from ..errors import AppError
from ..models import JournalEntry, Record, User
from ..schemas import JournalIn
from ..security import health_consent, require_csrf_header
from .records import record_out

router = APIRouter(tags=["calendar and lifestyle"], dependencies=[Depends(require_csrf_header)])
LIFESTYLE = {"sleep", "hydration", "mood", "activity"}


def journal_out(j: JournalEntry) -> dict:
    out = {"id": j.id, "date": j.date, "kind": j.kind, "createdAt": j.created_at.isoformat(), **(j.data or {})}
    if j.note:
        out["note"] = j.note
    return out


@router.get("/journal")
def list_journal(
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    kind: str | None = Query(default=None, pattern="^(period|symptom|sleep|hydration|mood|activity|note)$"),
    user: User = Depends(health_consent),
    db: Session = Depends(get_db),
):
    q = db.query(JournalEntry).filter_by(user_id=user.id)
    if date_from:
        q = q.filter(JournalEntry.date >= date_from.isoformat())
    if date_to:
        q = q.filter(JournalEntry.date <= date_to.isoformat())
    if kind:
        q = q.filter(JournalEntry.kind == kind)
    return {"entries": [journal_out(j) for j in q.order_by(JournalEntry.date.desc()).limit(5000)]}


@router.put("/journal/{entry_id}")
def upsert_entry(entry_id: str, body: JournalIn, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    if body.id != entry_id:
        raise AppError(422, "id_mismatch", "The entry id in the path and body differ.")
    j = db.get(JournalEntry, entry_id)
    if j and j.user_id != user.id:
        raise AppError(404, "not_found", "Entry not found.")
    created = body.createdAt or datetime.now(timezone.utc)
    if j:
        j.date, j.kind, j.data, j.note = body.date.isoformat(), body.kind, body.payload(), body.note
    else:
        j = JournalEntry(id=entry_id, user_id=user.id, date=body.date.isoformat(), kind=body.kind, data=body.payload(), note=body.note, created_at=created)
        db.add(j)
    db.commit()
    return journal_out(j)


@router.delete("/journal/{entry_id}", status_code=204)
def delete_entry(entry_id: str, response: Response, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    j = db.get(JournalEntry, entry_id)
    if not j or j.user_id != user.id:
        raise AppError(404, "not_found", "Entry not found.")
    db.delete(j)
    db.commit()
    response.status_code = 204
    return response


@router.delete("/journal", status_code=204)
def delete_all_entries(response: Response, user: User = Depends(health_consent), db: Session = Depends(get_db)):
    db.query(JournalEntry).filter_by(user_id=user.id).delete()
    db.commit()
    response.status_code = 204
    return response


@router.get("/calendar", summary="Entries and test dates for one month")
def calendar(month: str = Query(pattern=r"^\d{4}-\d{2}$"), user: User = Depends(health_consent), db: Session = Depends(get_db)):
    y, m = map(int, month.split("-"))
    start = date(y, m, 1)
    end = (date(y + (m == 12), m % 12 + 1, 1)) - timedelta(days=1)
    entries = db.query(JournalEntry).filter(
        JournalEntry.user_id == user.id, JournalEntry.date >= start.isoformat(), JournalEntry.date <= end.isoformat()
    )
    recs = db.query(Record).filter(
        Record.user_id == user.id,
        Record.created_at >= datetime(start.year, start.month, start.day, tzinfo=timezone.utc),
        Record.created_at < datetime(end.year, end.month, end.day, tzinfo=timezone.utc) + timedelta(days=1),
    )
    days: dict[str, dict] = defaultdict(lambda: {"entries": [], "tests": []})
    for j in entries:
        days[j.date]["entries"].append(journal_out(j))
    for r in recs:
        out = record_out(r)
        out.pop("image", None)
        days[r.created_at.date().isoformat()]["tests"].append(out)
    # Cycle estimates are calculated in the browser and always labelled as estimates.
    return {"month": month, "days": days}


@router.get("/lifestyle/weekly", summary="Daily lifestyle values for the last N days, gaps left empty")
def weekly(days: int = Query(default=7, ge=1, le=90), user: User = Depends(health_consent), db: Session = Depends(get_db)):
    today = date.today()
    start = today - timedelta(days=days - 1)
    rows = db.query(JournalEntry).filter(
        JournalEntry.user_id == user.id, JournalEntry.date >= start.isoformat(), JournalEntry.kind.in_(LIFESTYLE)
    )
    acc: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))
    for j in rows:
        d = j.data or {}
        if j.kind == "sleep":
            acc[j.date]["sleep_hours"].append(d["hours"])
        elif j.kind == "hydration":
            acc[j.date]["glasses"].append(d["glasses"])
        elif j.kind == "mood":
            acc[j.date]["mood"].append(d["mood"])
            acc[j.date]["stress"].append(d["stress"])
            if d.get("energy") is not None:
                acc[j.date]["energy"].append(d["energy"])
        elif j.kind == "activity":
            acc[j.date]["active_minutes"].append(d["minutes"])
    metrics = ["sleep_hours", "glasses", "mood", "stress", "energy", "active_minutes"]
    series = []
    for i in range(days):
        day = (start + timedelta(days=i)).isoformat()
        vals = acc.get(day, {})
        row = {"date": day}
        for k in metrics:
            v = vals.get(k)
            # Sums for amounts, means for scores. Missing days stay null, never zero.
            row[k] = None if not v else round(sum(v) if k in ("glasses", "active_minutes") else sum(v) / len(v), 2)
        series.append(row)
    return {"days": series}
