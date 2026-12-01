from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Comparison, JournalEntry, Record, SessionToken, User
from ..schemas import ProfileOut, ProfilePatch
from ..security import current_user, require_csrf_header
from .auth import profile
from .records import record_out
from .journal import journal_out

router = APIRouter(prefix="/profile", tags=["profile"], dependencies=[Depends(require_csrf_header)])


@router.get("", response_model=ProfileOut)
def get_profile(user: User = Depends(current_user)):
    return profile(user)


@router.patch("", response_model=ProfileOut)
def update_profile(body: ProfilePatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if body.display_name is not None:
        user.display_name = body.display_name.strip()
    if body.consent_health_data is not None:
        user.consent_health_data = body.consent_health_data
        user.consent_at = datetime.now(timezone.utc)
    if body.consent_images is not None:
        user.consent_images = body.consent_images
        if not body.consent_images:
            # Withdrawing image consent removes stored images straight away.
            db.query(Record).filter_by(user_id=user.id).update({Record.image: None})
    if body.preferences is not None:
        user.preferences = body.preferences
    db.commit()
    return profile(user)


@router.get("/export", summary="Download all of your data as JSON")
def export(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "profile": profile(user).model_dump(mode="json"),
        "records": [record_out(r) for r in db.query(Record).filter_by(user_id=user.id).order_by(Record.created_at)],
        "journal": [journal_out(j) for j in db.query(JournalEntry).filter_by(user_id=user.id).order_by(JournalEntry.date)],
    }


@router.delete("", status_code=204, summary="Delete the account and every stored record")
def delete_account(response: Response, user: User = Depends(current_user), db: Session = Depends(get_db)):
    for model in (Record, JournalEntry, Comparison, SessionToken):
        db.query(model).filter_by(user_id=user.id).delete()
    db.delete(user)
    db.commit()
    response.delete_cookie("lumenova_session", path="/")
    response.status_code = 204
    return response
