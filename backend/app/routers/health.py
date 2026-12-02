from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..services import roboflow

router = APIRouter(tags=["health"])


@router.get("/health", summary="Service health")
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        database = "ok"
    except Exception:
        database = "unavailable"
    s = get_settings()
    return {
        "status": "ok" if database == "ok" else "degraded",
        "database": database,
        "model": roboflow.model_info(),
        "gemini": {"configured": s.gemini_configured, "model": s.gemini_model},
        "email": {"configured": s.smtp_configured},
    }
